from utils.db import db
from datetime import datetime, timezone

class Ticket(db.Model):
    __tablename__ = 'tickets'

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(20), default='abierto') 
    
    client_severity = db.Column(db.String(20), default='media')
    system_priority = db.Column(db.String(20), default='media')
    
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    first_response_at = db.Column(db.DateTime, nullable=True)
    resolved_at = db.Column(db.DateTime, nullable=True)
    metric = db.relationship('TicketMetric', backref='ticket', uselist=False, cascade="all, delete-orphan")
    
    # Relación 1:N hacia la auditoría del SLA
    sla_audit_logs = db.relationship('SlaAuditLog', backref='ticket', lazy='dynamic', cascade="all, delete-orphan")

    sla_policy_id = db.Column(db.Integer, db.ForeignKey('sla_policies.id'), nullable=True)
    first_response_due_at = db.Column(db.DateTime, nullable=True)
    resolution_due_at = db.Column(db.DateTime, nullable=True)

    sla_recalculated_at = db.Column(db.DateTime, nullable=True)
    sla_recalculation_count = db.Column(db.Integer, default=0)

    # 🛡️ SEGURIDAD DE BASE DE DATOS: DB-Level Constraints
    # RESTRICT: Evita que se borre un usuario si tiene tickets creados (Protección de historial)
    client_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='RESTRICT'), nullable=False)
    
    # SET NULL: Si un técnico es eliminado, el ticket sobrevive pero queda sin asignar
    tech_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True) 

    # SET NULL: Si se borra una política SLA, el ticket no explota, solo pierde la política
    sla_policy_id = db.Column(db.Integer, db.ForeignKey('sla_policies.id', ondelete='SET NULL'), nullable=True)
    
    # 🚀 FUNDAMENTAL: Relación explícita con back_populates.
    # El cascade asegura que si borras un ticket, sus referencias a archivos se borren también.
    attachments = db.relationship('Attachment', back_populates='ticket', lazy=True, cascade="all, delete-orphan")

    def calculate_sla_status(self, target='resolution'):
        if self.status in ['resuelto', 'cerrado']:
            return 'completado'
            
        due_at = self.first_response_due_at if target == 'first_response' else self.resolution_due_at
        completed_at = self.first_response_at if target == 'first_response' else self.resolved_at

        if not due_at:
            return 'sin_sla'

        if completed_at:
            if completed_at.tzinfo is None:
                completed_at = completed_at.replace(tzinfo=timezone.utc)
            if due_at.tzinfo is None:
                due_at = due_at.replace(tzinfo=timezone.utc)
                
            return 'completado_a_tiempo' if completed_at <= due_at else 'completado_vencido'

        now = datetime.now(timezone.utc)
        if due_at.tzinfo is None:
            due_at = due_at.replace(tzinfo=timezone.utc)

        hours_left = (due_at - now).total_seconds() / 3600

        if hours_left < 0:
            return 'vencido'
        elif hours_left <= 2:
            return 'por_vencer'
        else:
            return 'en_tiempo'

    def serialize(self):
        def format_date(dt):
            if not dt:
                return None
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt.isoformat().replace('+00:00', 'Z')

        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "status": self.status,
            "client_severity": self.client_severity,
            "system_priority": self.system_priority,
            "created_at": format_date(self.created_at),
            "updated_at": format_date(self.updated_at),
            "first_response_at": format_date(self.first_response_at),
            "resolved_at": format_date(self.resolved_at),
            "first_response_due_at": format_date(self.first_response_due_at),
            "resolution_due_at": format_date(self.resolution_due_at),
            "sla_recalculated_at": format_date(self.sla_recalculated_at),
            "sla_recalculation_count": self.sla_recalculation_count,
            "sla_first_response_status": self.calculate_sla_status('first_response'),
            "sla_resolution_status": self.calculate_sla_status('resolution'),
            "client_id": self.client_id,
            "tech_id": self.tech_id,
            "client_name": self.client.username if hasattr(self, 'client') and self.client else "Desconocido",
            "tech_name": self.tech.username if hasattr(self, 'tech') and self.tech else "Sin asignar",
            # 🚀 El frontend ahora recibirá correctamente la lista de archivos
            "attachments": [att.serialize() for att in self.attachments] if self.attachments else []
        }