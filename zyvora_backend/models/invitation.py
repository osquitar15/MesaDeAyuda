from utils.db import db
from datetime import datetime, timedelta
import secrets

class InvitationCode(db.Model):
    __tablename__ = 'invitation_codes'
    
    id = db.Column(db.Integer, primary_key=True)
    
    # 🛡️ ARCHITECTURE UPGRADE: 255 para soportar tokens criptográficos largos
    code = db.Column(db.String(255), unique=True, nullable=False) 
    
    # 🛡️ Ligar la invitación a un correo específico
    email = db.Column(db.String(120), nullable=True, index=True) 
    
    # Mantenemos ambos por retrocompatibilidad de tu código
    role_assigned = db.Column(db.String(20), nullable=False) 
    role = db.Column(db.String(20), nullable=False, default='client') 
    
    is_used = db.Column(db.Boolean, default=False)
    expires_at = db.Column(db.DateTime, nullable=False)
    
    # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    # 🛡️ AUDITORÍA ENTERPRISE (NUEVO)
    # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    used_at = db.Column(db.DateTime, nullable=True)
    used_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    
    # nullable=True para NO ROMPER la migración en producción con registros legacy.
    # Se forzará su uso en la capa de servicios (AuthService).
    created_by_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    # Le indicamos a PostgreSQL que asigne un valor por defecto nativo a los registros existentes
    created_at = db.Column(db.DateTime, default=datetime.utcnow, server_default=db.func.now(), nullable=False)

    @staticmethod
    def generate_code(role, admin_id=None, days_valid=7):
        """Generador clásico para retrocompatibilidad (Ej: ZYV-A8F9B2C)"""
        random_str = secrets.token_hex(4).upper()
        return InvitationCode(
            code=f"ZYV-{random_str}",
            role_assigned=role,
            role=role, # Sincronizamos ambos campos
            created_by_id=admin_id,
            expires_at=datetime.utcnow() + timedelta(days=days_valid)
        )

    @staticmethod
    def generate_email_token(email, role, admin_id=None, days_valid=3):
        """🛡️ Generador Enterprise para invitaciones por correo."""
        secure_token = secrets.token_urlsafe(64)
        return InvitationCode(
            code=secure_token,
            email=email.lower(),
            role_assigned=role,
            role=role, # Sincronizamos ambos campos
            created_by_id=admin_id,
            expires_at=datetime.utcnow() + timedelta(days=days_valid) 
        )

    def to_dict(self):
        """Serializador seguro para el Panel Admin en el Frontend"""
        return {
            "id": self.id,
            "email": self.email,
            "code_preview": self.code[:15] + "..." if len(self.code) > 20 else self.code, # No enviamos el token completo al dashboard
            "role_assigned": self.role_assigned,
            "is_used": self.is_used,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "used_at": self.used_at.isoformat() if self.used_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "is_expired": self.expires_at < datetime.utcnow() if self.expires_at else True
        }