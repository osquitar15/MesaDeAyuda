import uuid
from datetime import datetime, timezone
from sqlalchemy import JSON
from sqlalchemy.types import TypeDecorator
from sqlalchemy.dialects.postgresql import UUID, JSONB
from utils.db import db

# ---------------------------------------------------------
# 🛠️ ABSTRACCIÓN DE TIPO DE DATO (CI/CD COMPATIBILITY)
# ---------------------------------------------------------
class VariantJSON(TypeDecorator):
    """
    Usa JSONB nativo cuando el motor es PostgreSQL.
    Cae de forma segura a JSON estándar para SQLite/Testing.
    """
    impl = JSON  # Tipo base por defecto para que SQLAlchemy entienda la estructura
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == 'postgresql':
            return dialect.type_descriptor(JSONB())
        else:
            return dialect.type_descriptor(JSON())

# ---------------------------------------------------------
# MODELO
# ---------------------------------------------------------
class AuditSecurityLog(db.Model):
    __tablename__ = 'audit_security_logs'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    
    event_type = db.Column(db.String(50), nullable=False, index=True) 
    ip_address = db.Column(db.String(45), nullable=True)
    user_agent = db.Column(db.Text, nullable=True)
    severity = db.Column(db.String(20), default='INFO') 
    
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    
    # Aplicamos la abstracción aquí:
    details = db.Column(VariantJSON, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "event_type": self.event_type,
            "ip_address": self.ip_address,
            "user_agent": self.user_agent,
            "severity": self.severity,
            "details": self.details,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }