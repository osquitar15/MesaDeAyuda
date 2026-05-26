from datetime import datetime, timezone
from utils.db import db

class SlaAuditLog(db.Model):
    __tablename__ = 'sla_audit_logs'
    
    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey('tickets.id', ondelete='CASCADE'), nullable=False)
    
    # Estados: 'STARTED', 'PAUSED', 'RESUMED', 'BREACHED_RESPONSE', 'BREACHED_RESOLUTION', 'COMPLETED'
    event_type = db.Column(db.String(50), nullable=False) 
    
    # CRÍTICO: UTC estricto para evitar problemas de timezone
    timestamp = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    
    actor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    details = db.Column(db.String(255), nullable=True)

    # Índices empresariales
    __table_args__ = (
        db.Index('idx_sla_audit_ticket', 'ticket_id'),
        db.Index('idx_sla_audit_event_time', 'event_type', 'timestamp'),
    )