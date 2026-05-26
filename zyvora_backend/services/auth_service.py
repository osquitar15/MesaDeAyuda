import uuid
import secrets
import re
import os
import threading 
import json           
import urllib.request
from urllib.error import URLError
from datetime import datetime, timedelta, timezone
from flask import current_app, request
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import create_access_token, create_refresh_token
from utils.validators import validate_password_strength

try:
    import gevent
    HAS_GEVENT = True
except ImportError:
    HAS_GEVENT = False

from models.user import User
from models.invitation import InvitationCode
from models.reset_token import PasswordResetToken
from models.user_session import UserSession
from models.audit_security_log import AuditSecurityLog
from utils.db import db

# 🚀 TRABAJADOR ASÍNCRONO NATIVO (Libre de contexto Flask y Requests)
def send_async_email(subject, recipient_email, html_content):
    """Envía correos por HTTPS nativo sin chocar con Gevent"""
    try:
        print(f"⏳ [HILO ASÍNCRONO] Conectando a Brevo API por HTTPS nativo...", flush=True)
        
        api_key = os.getenv('BREVO_API_KEY')
        sender_email = os.getenv('MAIL_DEFAULT_SENDER', 'zyvora.supportsystem@gmail.com')
        
        if not api_key:
            print("🚨 [HILO ASÍNCRONO] FALTA LA VARIABLE BREVO_API_KEY", flush=True)
            return

        url = "https://api.brevo.com/v3/smtp/email"
        headers = {
            "accept": "application/json",
            "api-key": api_key,
            "content-type": "application/json"
        }
        payload = {
            "sender": {"email": sender_email, "name": "Zyvora Support"},
            "to": [{"email": recipient_email}],
            "subject": subject,
            "htmlContent": html_content
        }
        
        # Codificar a bytes (Requisito de urllib)
        data = json.dumps(payload).encode('utf-8')
        
        # Crear la petición e invocarla
        req = urllib.request.Request(url, data=data, headers=headers, method='POST')
        
        with urllib.request.urlopen(req, timeout=10) as response:
            status = response.getcode()
            if status in [200, 201, 202]:
                print(f"✅ [HILO ASÍNCRONO] ¡Correo entregado a {recipient_email} vía API Nativa!", flush=True)
            else:
                print(f"🚨 [HILO ASÍNCRONO] Brevo respondió código: {status}", flush=True)
                
    except URLError as e:
        print(f"🚨 [HILO ASÍNCRONO] Error de red nativo: {e.reason}", flush=True)
    except Exception as e:
        print(f"🚨 [HILO ASÍNCRONO] Error CRÍTICO asíncrono: {e}", flush=True)

class AuthService:
    @staticmethod
    def reset_password(token, data):
        password = data.get('password')
        if not password: return {"error": "La contraseña es requerida."}, 400

        is_valid, msg = validate_password_strength(password)
        if not is_valid: return {"error": msg}, 400

        reset_record = PasswordResetToken.query.filter_by(token=token, is_used=False).first()
        # Asumiendo que tu modelo PasswordResetToken tiene 'expires_at'
        if not reset_record or reset_record.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
            return {"error": "El enlace es inválido o ha expirado."}, 400

        user = User.query.get(reset_record.user_id)
        if not user: return {"error": "Usuario no encontrado."}, 404

        user.password_hash = generate_password_hash(password)
        
        # 🛡️ HARDENING: Invalidación global de sesiones al cambiar contraseña
        user.token_version = (getattr(user, 'token_version', 0) or 0) + 1
        
        UserSession.query.filter_by(user_id=user.id, is_active=True).update(
            {"is_active": False, "revoked_at": datetime.now(timezone.utc)}
        )

        reset_record.is_used = True
        AuthService._log_security_event(user.id, "PASSWORD_RESET", severity='WARNING')
        db.session.commit()

        return {"message": "Contraseña actualizada exitosamente. Todas las sesiones anteriores fueron cerradas."}, 200
    @staticmethod
    def _log_security_event(user_id, event_type, details=None, severity='INFO'):
        """🛡️ Función auxiliar para registrar auditoría OWASP"""
        ip = request.remote_addr if request else None
        ua = request.user_agent.string if request else None
        
        log = AuditSecurityLog(
            user_id=user_id, event_type=event_type, ip_address=ip,
            user_agent=ua, severity=severity, details=details
        )
        db.session.add(log)
        # No hacemos commit aquí, dejamos que la función principal lo haga

    @staticmethod
    def register_user(data):
        username = data.get('username') or data.get('name') 
        email = data.get('email')
        password = data.get('password')
        invitation_code = data.get('invitation_code') or data.get('code')

        faltantes = []
        if not username: faltantes.append("Nombre")
        if not email: faltantes.append("Correo")
        if not password: faltantes.append("Contraseña")
        if not invitation_code: faltantes.append("Código de Invitación")

        if len(faltantes) > 0:
            return {"error": f"Faltan los siguientes datos: {', '.join(faltantes)}"}, 400

        is_valid, msg = validate_password_strength(password)
        if not is_valid: return {"error": msg}, 400

        if User.query.filter_by(email=email).first():
            return {"error": "Este correo ya está registrado."}, 400

        codigo_valido = InvitationCode.query.filter_by(code=invitation_code, is_used=False).first()
        
        if not codigo_valido:
            AuthService._log_security_event(None, "REGISTER_FAILED", {"reason": "invalid_code", "email": email}, 'WARNING')
            return {"error": "El código de invitación o enlace es inválido o ya fue usado."}, 400
            
        if codigo_valido.expires_at < datetime.utcnow():
            return {"error": "Este enlace de invitación ha expirado. Solicita uno nuevo al administrador."}, 400

        if codigo_valido.email and codigo_valido.email.lower() != email.lower():
            AuthService._log_security_event(None, "TOKEN_HIJACKING_ATTEMPT", {"invited": codigo_valido.email, "attempted": email}, 'CRITICAL')
            return {"error": "Este enlace de invitación no te pertenece."}, 403

        hashed_password = generate_password_hash(password)
        
        # 🛡️ FIX: El rol viene ESTRICTAMENTE de la base de datos, nunca de la entrada del usuario.
        rol_asignado = getattr(codigo_valido, 'role_assigned', 'client')

        nuevo_usuario = User(
            username=username, email=email,
            password_hash=hashed_password, role=rol_asignado
        )

        db.session.add(nuevo_usuario)
        db.session.flush() # Flush para obtener el nuevo_usuario.id
        
        # 🛡️ AUDITORÍA ENTERPRISE: Registramos quién y cuándo usó el token
        codigo_valido.is_used = True
        codigo_valido.used_at = datetime.utcnow()
        codigo_valido.used_by_user_id = nuevo_usuario.id
        
        AuthService._log_security_event(nuevo_usuario.id, "USER_REGISTERED")
        db.session.commit()

        return {"message": "Usuario registrado exitosamente"}, 201

    @staticmethod
    def login_user(data):
        email = data.get('email')
        password = data.get('password')

        if not email or not password:
            return {"error": "Correo y contraseña son requeridos"}, 400

        user = User.query.filter_by(email=email).first()

        if not user:
            AuthService._log_security_event(None, "LOGIN_FAILED", {"email_attempted": email}, 'WARNING')
            db.session.commit()
            return {"error": "Credenciales inválidas"}, 401

        if user.account_locked_until and user.account_locked_until > datetime.now(timezone.utc).replace(tzinfo=None):
            remaining_time = (user.account_locked_until - datetime.now(timezone.utc).replace(tzinfo=None)).seconds // 60
            return {"error": f"Cuenta bloqueada. Intente en {remaining_time + 1} minutos."}, 403

        if not check_password_hash(user.password_hash, password):
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= 5:
                user.account_locked_until = datetime.now(timezone.utc) + timedelta(minutes=15)
                AuthService._log_security_event(user.id, "ACCOUNT_LOCKED", severity='CRITICAL')
            
            AuthService._log_security_event(user.id, "LOGIN_FAILED", severity='WARNING')
            db.session.commit()
            return {"error": "Credenciales inválidas"}, 401

        if not getattr(user, 'is_active', True):
            return {"error": "Cuenta inhabilitada."}, 403

        user.failed_login_attempts = 0
        user.account_locked_until = None
        user.last_login_at = datetime.now(timezone.utc)

        token_family_id = str(uuid.uuid4())
        device_info = request.user_agent.string if request else "Unknown Device"
        ip_address = request.remote_addr if request else "Unknown IP"
        
        expires_delta = current_app.config.get('JWT_REFRESH_TOKEN_EXPIRES', timedelta(days=7))
        
        session_record = UserSession(
            user_id=user.id,
            token_family_id=token_family_id,
            device_info=device_info,
            ip_address=ip_address,
            expires_at=datetime.now(timezone.utc) + expires_delta
        )
        db.session.add(session_record)
        
        AuthService._log_security_event(user.id, "LOGIN_SUCCESS")
        db.session.commit()

        claims = {
            "family_id": token_family_id,
            "tv": user.token_version
        }
        access_token = create_access_token(identity=str(user.id), additional_claims=claims)
        refresh_token = create_refresh_token(identity=str(user.id), additional_claims=claims)

        return {
            "message": "Login exitoso",
            "access_token": access_token,
            "refresh_token": refresh_token,
            "user": user.to_dict()
        }, 200

    @staticmethod
    def refresh_session(user_id, jwt_payload):
        family_id = jwt_payload.get("family_id")
        
        session = UserSession.query.filter_by(token_family_id=family_id, user_id=int(user_id)).first()

        if not session:
            return {"error": "Sesión inválida"}, 401

        if not session.is_active:
            UserSession.query.filter_by(user_id=int(user_id)).update({"is_active": False, "revoked_at": datetime.now(timezone.utc)})
            AuthService._log_security_event(int(user_id), "TOKEN_REUSE_DETECTED", severity='CRITICAL')
            db.session.commit()
            return {"error": "Brecha de seguridad detectada. Inicie sesión nuevamente."}, 401

        session.is_active = False 
        
        new_family_id = str(uuid.uuid4())
        new_session = UserSession(
            user_id=int(user_id),
            token_family_id=new_family_id,
            device_info=session.device_info,
            ip_address=request.remote_addr if request else session.ip_address,
            expires_at=datetime.now(timezone.utc) + current_app.config.get('JWT_REFRESH_TOKEN_EXPIRES', timedelta(days=7))
        )
        
        db.session.add(new_session)
        AuthService._log_security_event(int(user_id), "TOKEN_ROTATED")
        db.session.commit()
        user = User.query.get(int(user_id))
        if not user:
            return {"error": "Usuario no encontrado"}, 401

        claims = {
            "family_id": new_family_id,
            "tv": user.token_version
        }
        new_access_token = create_access_token(identity=str(user_id), additional_claims=claims)
        new_refresh_token = create_refresh_token(identity=str(user_id), additional_claims=claims)

        return {
            "access_token": new_access_token,
            "refresh_token": new_refresh_token
        }, 200

    @staticmethod
    def logout_user(jwt_payload):
        family_id = jwt_payload.get("family_id")
        user_id = jwt_payload.get("sub")
        
        if family_id and user_id:
            session = UserSession.query.filter_by(token_family_id=family_id, user_id=int(user_id)).first()
            if session and session.is_active:
                session.is_active = False
                session.revoked_at = datetime.now(timezone.utc)
                AuthService._log_security_event(int(user_id), "LOGOUT_SUCCESS")
                db.session.commit()

    @staticmethod
    def forgot_password(data):
        email = data.get('email')
        print(f"🔍 [FORGOT PASSWORD] Solicitud recibida para: {email}", flush=True)
        
        user = User.query.filter_by(email=email).first()
        success_message = {"message": "Si el correo está registrado, recibirás un enlace de recuperación."}
        
        if not user: 
            return success_message, 200

        print(f"✅ [FORGOT PASSWORD] Usuario validado. Generando token...", flush=True)
        raw_token = secrets.token_urlsafe(64)
        old_tokens = PasswordResetToken.query.filter_by(user_id=user.id, is_used=False).all()
        for ot in old_tokens: ot.is_used = True
            
        new_token = PasswordResetToken(user_id=user.id, token=raw_token)
        db.session.add(new_token)
        db.session.commit()

        try:
            frontend_url = os.getenv('FRONTEND_URL', 'http://localhost:5173')
            reset_link = f"{frontend_url}/reset-password/{raw_token}"
            
            subject = "Recuperación de Contraseña - Zyvora"
            html_body = f"""
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 10px;">
                <h2 style="color: #0b1b3d;">Zyvora ITSM</h2>
                <p>Hola <b>{user.username}</b>,</p>
                <p>Hemos recibido una solicitud para restablecer tu contraseña. Haz clic en el botón de abajo para continuar:</p>
                <a href='{reset_link}' style='display: inline-block; padding: 12px 24px; background-color: #00a2ff; color: white; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0;'>Restablecer Contraseña</a>
                <p style="color: #6b7280; font-size: 12px;">Este enlace expira en 15 minutos. Si no fuiste tú, ignora este mensaje.</p>
            </div>
            """
            
            app = current_app._get_current_object()
            print(f"🚀 [FORGOT PASSWORD] Despachando llamada HTTP asíncrona nativa...", flush=True)
            
            if HAS_GEVENT:
                # 🛡️ FIX: Ya no pasamos "app", es un hilo totalmente independiente
                gevent.spawn(send_async_email, subject, user.email, html_body)
            else:
                thread = threading.Thread(target=send_async_email, args=[subject, user.email, html_body])
                thread.start()

            return success_message, 200
        except Exception as e:
            print(f"🚨 [FORGOT PASSWORD] Error preparando petición HTTP: {e}", flush=True)
            return {"error": "Error interno del sistema."}, 500

    @staticmethod
    def send_invitation_email(admin_user_id, data):
        email = data.get('email')
        role = data.get('role', 'client')
        custom_message = data.get('message', '') # NUEVO: Mensaje opcional del admin

        if not email: return {"error": "El correo es requerido."}, 400
        if User.query.filter_by(email=email).first(): 
            return {"error": "Este usuario ya está registrado en el sistema."}, 400

        # Invalidar invitaciones previas del mismo correo por seguridad
        old_invites = InvitationCode.query.filter_by(email=email, is_used=False).all()
        for inv in old_invites: 
            inv.is_used = True
            inv.used_at = datetime.utcnow()

        # 🛡️ Pasamos el admin_id para la auditoría (usando tu método modificado)
        new_invite = InvitationCode.generate_email_token(email=email, role=role, admin_id=admin_user_id)
        db.session.add(new_invite)
        
        try:
            frontend_url = os.getenv('FRONTEND_URL', 'http://localhost:5173')
            register_link = f"{frontend_url}/register?token={new_invite.code}&email={email}"
            
            subject = f"Invitación corporativa a Zyvora ITSM ({role.upper()})"
            
            # 🎨 HTML Enterprise Polish
            msg_html = f"<p style='padding: 15px; background: #f8fafc; border-left: 4px solid #00a2ff; font-style: italic; color: #475569; border-radius: 4px;'>\"{custom_message}\"</p>" if custom_message else ""
            
            html_body = f"""
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; padding: 30px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
                <div style="text-align: center; margin-bottom: 25px;">
                    <h2 style="color: #0f172a; margin: 0; font-size: 24px;">Bienvenido a Zyvora</h2>
                </div>
                <p style="color: #334155; font-size: 16px; line-height: 1.6;">Se te ha invitado a unirte a nuestra plataforma corporativa con el rol de <strong>{role.upper()}</strong>.</p>
                {msg_html}
                <div style="text-align: center; margin: 35px 0;">
                    <a href='{register_link}' style='display: inline-block; padding: 14px 28px; background-color: #0ea5e9; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; transition: background-color 0.3s;'>Configurar mi Cuenta</a>
                </div>
                <p style="color: #64748b; font-size: 13px; line-height: 1.5; border-top: 1px solid #e2e8f0; padding-top: 20px;">
                    <strong>Seguridad:</strong> Este enlace es único, intransferible y expirará en 72 horas. Si no esperabas esta invitación, puedes ignorar este correo.
                </p>
            </div>
            """
            
            # Usando tu arquitectura asíncrona actual que funciona perfecto
            if HAS_GEVENT:
                gevent.spawn(send_async_email, subject, email, html_body)
            else:
                thread = threading.Thread(target=send_async_email, args=[subject, email, html_body])
                thread.start()
            
            AuthService._log_security_event(admin_user_id, "INVITATION_EMAIL_SENT", {"invited_email": email, "role": role})
            db.session.commit()
            
            return {"message": f"Invitación enviada exitosamente a {email}"}, 200
            
        except Exception as e:
            db.session.rollback()
            print(f"🚨 Error enviando invitación API: {e}", flush=True)
            return {"error": "Error interno del sistema al intentar enviar el correo."}, 500
        
    @staticmethod
    def validate_invitation(token, email):
        """🛡️ Pre-flight check para el Frontend (UX/UI Enterprise)"""
        if not token or not email:
            return {"valid": False, "error": "Enlace incompleto o mal formado."}, 400
            
        invitation = InvitationCode.query.filter_by(code=token, email=email.lower()).first()
        
        if not invitation:
            # Audit log para cazar intentos de escaneo de tokens
            AuthService._log_security_event(None, "INVALID_TOKEN_PROBE", {"attempted_email": email}, 'WARNING')
            db.session.commit()
            return {"valid": False, "error": "El enlace de invitación no es válido o no existe."}, 404
            
        if invitation.is_used:
            return {"valid": False, "error": "Esta invitación ya fue utilizada."}, 400
            
        if invitation.expires_at < datetime.utcnow():
            return {"valid": False, "error": "Esta invitación ha expirado. Solicita una nueva."}, 400
            
        return {
            "valid": True, 
            "role": invitation.role_assigned,
            "email": invitation.email
        }, 200