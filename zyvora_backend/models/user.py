from utils.db import db
from datetime import datetime

class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True) 
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default='client')
    phone = db.Column(db.String(20), nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    sessions = db.relationship('UserSession', backref='user', lazy='dynamic', cascade="all, delete-orphan")
    # 🔥 FIX: Añadimos cascade para que si el usuario es purgado, sus logs no rompan la DB
    security_logs = db.relationship('AuditSecurityLog', backref='user', lazy='dynamic', cascade="all, delete-orphan")

    # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    # 🛡️ CAMPOS ENTERPRISE SECURITY (OWASP)
    # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    failed_login_attempts = db.Column(db.Integer, default=0, nullable=False)
    account_locked_until = db.Column(db.DateTime, nullable=True)
    last_login_at = db.Column(db.DateTime, nullable=True)
    password_changed_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    
    # 🔥 NUEVO: Control absoluto de sesiones JWT. 
    # Al incrementar este número, todos los JWT emitidos previamente mueren al instante.
    token_version = db.Column(db.Integer, server_default='1', default=1, nullable=False)
    # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    tickets_created = db.relationship('Ticket', foreign_keys='Ticket.client_id', backref='client', lazy=True)
    tickets_assigned = db.relationship('Ticket', foreign_keys='Ticket.tech_id', backref='tech', lazy=True)

    # 🧩 NUEVAS RELACIONES 1:1 PARA ACCOUNT CENTER
    profile = db.relationship('UserProfile', backref='user', uselist=False, cascade="all, delete-orphan")
    preferences = db.relationship('UserPreference', backref='user', uselist=False, cascade="all, delete-orphan")

    def to_dict(self, include_profile=False):
        """ATENCIÓN: Nunca expongas datos sensibles de seguridad (intentos fallidos, bloqueos) al frontend."""
        
        data = {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "role": self.role,
            "phone": self.phone,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None
        }
        
        if include_profile:
            data["profile"] = self.profile.to_dict() if self.profile else None
            data["preferences"] = self.preferences.to_dict() if self.preferences else None

        return data