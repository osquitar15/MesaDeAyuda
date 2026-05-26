from datetime import datetime, timezone
from utils.db import db
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.types import JSON

class Notification(db.Model):
    __tablename__ = 'notifications'

    id = db.Column(db.Integer, primary_key=True)
    
    # 🚀 ÍNDICE AÑADIDO: Vital para consultar rápido las notificaciones de un usuario
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    
    # 🚀 CAMBIO A SET NULL: Para no romper auditoría si un ticket se elimina
    ticket_id = db.Column(db.Integer, db.ForeignKey('tickets.id', ondelete='SET NULL'), nullable=True)
    
    # --- 🚀 NUEVOS CAMPOS ENTERPRISE ---
    # server_default asegura que si ya tienes datos en BD, la migración no falle
    type = db.Column(db.String(50), nullable=False, server_default='SYSTEM') 
    severity = db.Column(db.String(20), nullable=False, server_default='info') 
    metadata_payload = db.Column(JSON().with_variant(JSONB, 'postgresql'), nullable=True)
    read_at = db.Column(db.DateTime, nullable=True)
    # -----------------------------------

    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False) # Text evita límites de 255 chars
    
    # 🚀 ÍNDICE AÑADIDO: Para acelerar el contador de "Unread badges"
    is_read = db.Column(db.Boolean, default=False, index=True)
    
    # 🚀 ÍNDICE AÑADIDO: Para paginación descendente rápida
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    def serialize(self):
        dt = self.created_at
        if dt and dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
            
        read_dt = self.read_at
        if read_dt and read_dt.tzinfo is None:
            read_dt = read_dt.replace(tzinfo=timezone.utc)
            
        return {
            "id": self.id,
            "user_id": self.user_id,
            "ticket_id": self.ticket_id,
            "type": self.type,
            "severity": self.severity,
            "title": self.title,
            "message": self.message,
            "is_read": self.is_read,
            "metadata": self.metadata_payload,
            "created_at": dt.isoformat().replace('+00:00', 'Z') if dt else None,
            "read_at": read_dt.isoformat().replace('+00:00', 'Z') if read_dt else None
        }