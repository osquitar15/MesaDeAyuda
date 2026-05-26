import enum
from datetime import datetime, timezone
from utils.db import db
from sqlalchemy import JSON

class SlaEventType(enum.Enum):
    SLA_ATTACHED = "SLA_ATTACHED"
    FIRST_RESPONSE_MET = "FIRST_RESPONSE_MET"
    FIRST_RESPONSE_BREACHED = "FIRST_RESPONSE_BREACHED"
    RESOLUTION_MET = "RESOLUTION_MET"
    RESOLUTION_BREACHED = "RESOLUTION_BREACHED"
    PRIORITY_CHANGED = "PRIORITY_CHANGED"
    SLA_PAUSED = "SLA_PAUSED"
    SLA_RESUMED = "SLA_RESUMED"
    SLA_RECALCULATED = "SLA_RECALCULATED"

class SlaLog(db.Model):
    __tablename__ = 'sla_logs'

    id = db.Column(db.Integer, primary_key=True)
    
    ticket_id = db.Column(db.Integer, db.ForeignKey('tickets.id', ondelete='CASCADE'), nullable=False)
    policy_id = db.Column(db.Integer, db.ForeignKey('sla_policies.id', ondelete='SET NULL'), nullable=True)
    actor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    event_type = db.Column(db.Enum(SlaEventType, name="sla_event_types"), nullable=False)
    
    recorded_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    event_metadata = db.Column(JSON, nullable=True)

    def serialize(self):
        return {
            "id": self.id,
            "ticket_id": self.ticket_id,
            "policy_id": self.policy_id,
            "event_type": self.event_type.value,
            "recorded_at": self.recorded_at.isoformat().replace('+00:00', 'Z') if self.recorded_at else None,
            "actor_id": self.actor_id,
            "event_metadata": self.event_metadata or {}
        }