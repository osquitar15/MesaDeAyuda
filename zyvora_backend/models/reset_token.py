from utils.db import db
from datetime import datetime, timedelta

class PasswordResetToken(db.Model):
    __tablename__ = 'password_reset_tokens'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    token = db.Column(db.String(100), unique=True, nullable=False)
    expires_at = db.Column(db.DateTime, nullable=False)
    is_used = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Relación inversa para acceder a los datos del usuario desde el token
    user = db.relationship('User', backref=db.backref('reset_tokens', lazy=True))

    def __init__(self, user_id, token, expires_in_minutes=15):
        """Por defecto, el enlace de recuperación será válido solo por 15 minutos"""
        self.user_id = user_id
        self.token = token
        self.expires_at = datetime.utcnow() + timedelta(minutes=expires_in_minutes)

    def is_valid(self):
        """Verifica si el token no ha sido usado y aún no ha expirado"""
        return not self.is_used and datetime.utcnow() < self.expires_at