from flask import request, jsonify, make_response
from services.auth_service import AuthService
from flask_jwt_extended import (
    get_jwt_identity, jwt_required, get_jwt,
    set_access_cookies, set_refresh_cookies,
    unset_jwt_cookies,
    get_csrf_token
)
from models.user import User
from models.invitation import InvitationCode
from utils.db import db

def register():
    data = request.get_json()
    response, status_code = AuthService.register_user(data)
    return jsonify(response), status_code

def login():
    data = request.get_json()
    response_data, status_code = AuthService.login_user(data)

    if status_code != 200:
        return jsonify(response_data), status_code

    # 🛡️ Login exitoso
    resp = make_response(jsonify({
        "message": "Login exitoso",
        "user": response_data["user"]
    }))

    # 🛡️ Obtenemos ambos tokens generados por el servicio
    access_token = response_data.get("access_token")
    refresh_token = response_data.get("refresh_token")

    # 🛡️ Extraemos los strings de protección CSRF
    csrf_access = get_csrf_token(access_token)
    csrf_refresh = get_csrf_token(refresh_token) if refresh_token else None

    # 🛡️ Login exitoso: Inyectamos los CSRF explicitamente en el JSON para la RAM de React
    resp = make_response(jsonify({
        "message": "Login exitoso",
        "user": response_data["user"],
        "csrf_access_token": csrf_access,
        "csrf_refresh_token": csrf_refresh
    }))

    # 🛡️ Inyectamos las Cookies HttpOnly (para la sesión real)
    set_access_cookies(resp, access_token)
    if refresh_token:
        set_refresh_cookies(resp, refresh_token)

    return resp, 200

# 🛡️ verify_type=False permite hacer logout con el Access o el Refresh token
@jwt_required(verify_type=False, optional=True) 
def logout():
    jwt_payload = get_jwt()
    if jwt_payload:
        # 🛡️ Invalidamos la sesión en la base de datos (lo implementaremos en el servicio)
        AuthService.logout_user(jwt_payload)
        
    resp = make_response(jsonify({"message": "Sesión cerrada de forma segura"}))
    unset_jwt_cookies(resp)
    return resp, 200

# 🛡️ NUEVO ENDPOINT (Protegido estrictamente por el Refresh Token)
@jwt_required(refresh=True)
def refresh():
    """ 
    Llamado silenciosamente por el frontend cuando expira el access_token.
    Verifica la sesión en DB, genera nuevos tokens y rota la familia.
    """
    current_user_id = get_jwt_identity()
    jwt_payload = get_jwt() # Obtenemos el payload del refresh_token
    
    # 🛡️ Validar contra la base de datos y rotar (lo implementaremos en el servicio)
    response_data, status_code = AuthService.refresh_session(current_user_id, jwt_payload)
    
    if status_code != 200:
        # Si la sesión fue revocada o es un ataque, destruimos las cookies
        resp = make_response(jsonify(response_data), status_code)
        unset_jwt_cookies(resp)
        return resp
# 🛡️ Extraemos los nuevos CSRF tokens rotados
    new_access_token = response_data["access_token"]
    new_refresh_token = response_data.get("refresh_token")
    
    new_csrf_access = get_csrf_token(new_access_token)
    new_csrf_refresh = get_csrf_token(new_refresh_token) if new_refresh_token else None

    # 🛡️ Sesión válida: Inyectamos en JSON y Cookies
    resp = make_response(jsonify({
        "message": "Token rotado exitosamente",
        "csrf_access_token": new_csrf_access,
        "csrf_refresh_token": new_csrf_refresh
    }))
    
    set_access_cookies(resp, new_access_token)
    if new_refresh_token:
        set_refresh_cookies(resp, new_refresh_token)
    
    return resp, 200


def forgot_password():
    data = request.get_json()
    response, status_code = AuthService.forgot_password(data)
    return jsonify(response), status_code


def reset_password(token):
    data = request.get_json()
    response, status_code = AuthService.reset_password(token, data)
    return jsonify(response), status_code


@jwt_required()
def generate_invite_code():
    current_user_id = get_jwt_identity()
    user = User.query.get(int(current_user_id))
    
    if not user or user.role != 'admin':
        return {"error": "Acceso denegado. Solo los administradores pueden generar invitaciones."}, 403

    data = request.get_json()
    role_requested = data.get('role', 'client') 
    email_to_invite = data.get('email') # 🆕 Obtenemos el correo si lo envían

    # 🛡️ Si envían un correo, usamos la nueva arquitectura por email
    if email_to_invite:
        response, status_code = AuthService.send_invitation_email(int(current_user_id), data)
        return jsonify(response), status_code

    # ⚙️ MODO RETROCOMPATIBLE: Si no envían correo, generamos código manual
    nuevo_codigo = InvitationCode.generate_code(role=role_requested, days_valid=7)
    db.session.add(nuevo_codigo)
    db.session.commit()
    
    return {"message": "Código manual generado exitosamente", "code": nuevo_codigo.code, "role": role_requested}, 201

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 🛡️ NUEVOS ENDPOINTS: INVITATION FLOW ENTERPRISE
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

def validate_invitation_link():
    """
    🛡️ Público: Pre-flight check para el Frontend (Se usa antes de renderizar el Register)
    """
    token = request.args.get('token')
    email = request.args.get('email')
    
    response, status_code = AuthService.validate_invitation(token, email)
    return jsonify(response), status_code

@jwt_required()
def get_all_invitations():
    """
    🛡️ Protegido: Devuelve el historial de invitaciones para la Data Table del Panel Admin.
    """
    current_user_id = get_jwt_identity()
    user = User.query.get(int(current_user_id))
    
    # RBAC: Verificación estricta de rol
    if not user or user.role != 'admin':
        return jsonify({"error": "Acceso denegado. Se requiere nivel de Administrador."}), 403

    # Traemos las más recientes primero
    invitations = InvitationCode.query.order_by(InvitationCode.created_at.desc()).all()
    
    # Utilizamos el serializador seguro que creamos en el modelo
    return jsonify([inv.to_dict() for inv in invitations]), 200