from models.user import User
from models.user_session import UserSession
from models.audit_security_log import AuditSecurityLog
from utils.db import db
from datetime import datetime, timezone
from werkzeug.security import generate_password_hash, check_password_hash

class SecurityService:
    @staticmethod
    def get_security_dashboard(user_id):
        # 1. Obtener sesiones activas (las que no han sido revocadas ni han expirado)
        now = datetime.now(timezone.utc)
        active_sessions = UserSession.query.filter(
            UserSession.user_id == user_id,
            UserSession.is_active == True,
            UserSession.expires_at > now
        ).order_by(UserSession.created_at.desc()).all()

        # 2. Obtener los últimos 10 logs de seguridad (logins, fallos, etc.)
        recent_logs = AuditSecurityLog.query.filter_by(user_id=user_id)\
            .order_by(AuditSecurityLog.created_at.desc()).limit(10).all()

        return {
            "active_sessions": [s.to_dict() for s in active_sessions],
            "security_logs": [l.to_dict() for l in recent_logs]
        }, 200

    @staticmethod
    def revoke_all_sessions(user_id):
        user = User.query.get(user_id)
        if not user:
            return {"error": "Usuario no encontrado"}, 404

        # 🚀 LA MAGIA ENTERPRISE: Incrementamos la versión del token
        # Esto invalida instantáneamente todos los JWT existentes a nivel matemático
        user.token_version += 1

        # Marcamos todas las sesiones en DB como inactivas
        UserSession.query.filter_by(user_id=user_id, is_active=True).update(
            {"is_active": False, "revoked_at": datetime.now(timezone.utc)}
        )

        # Registramos la auditoría
        log = AuditSecurityLog(
            user_id=user.id,
            event_type="ALL_SESSIONS_REVOKED",
            severity="WARNING",
            details={"reason": "user_initiated_global_logout"}
        )
        db.session.add(log)
        db.session.commit()

        return {"message": "Todas las sesiones han sido cerradas exitosamente."}, 200

    @staticmethod
    def change_password_enterprise(user_id, data):
        user = User.query.get(user_id)
        current_password = data.get('current_password')
        new_password = data.get('new_password')

        if not current_password or not new_password:
            return {"error": "Faltan datos"}, 400

        if not check_password_hash(user.password_hash, current_password):
            # Loguear intento fallido de cambio de contraseña
            log = AuditSecurityLog(user_id=user.id, event_type="PASSWORD_CHANGE_FAILED", severity="WARNING")
            db.session.add(log)
            db.session.commit()
            # 🚨 CAMBIAR AQUÍ: De 401 a 400 para no disparar el interceptor de cierre de sesión
            return {"error": "La contraseña actual es incorrecta"}, 400
        
        # 🛡️ Validar fuerza de la nueva contraseña (reutilizamos tu función del AuthService)
        from services.auth_service import AuthService
        is_valid, msg = AuthService.validate_password_strength(new_password)
        if not is_valid:
            return {"error": msg}, 400

        # Actualizar contraseña
        user.password_hash = generate_password_hash(new_password)
        user.password_changed_at = datetime.utcnow()
        
        # 🚀 Enterprise Standard: Al cambiar la clave, se cierran TODAS las demás sesiones
        user.token_version += 1
        UserSession.query.filter_by(user_id=user_id, is_active=True).update(
            {"is_active": False, "revoked_at": datetime.now(timezone.utc)}
        )

        # Auditoría de éxito
        log = AuditSecurityLog(user_id=user.id, event_type="PASSWORD_CHANGED", severity="INFO")
        db.session.add(log)
        db.session.commit()

        return {"message": "Contraseña actualizada. Se han cerrado tus otras sesiones."}, 200