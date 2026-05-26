from models.sla_log import SlaLog, SlaEventType
from utils.db import db
from datetime import datetime, timezone

class SlaAuditService:
    @staticmethod
    def log_event(ticket, event_type: SlaEventType, actor_id=None, metadata=None):
        """
        Registra un evento inmutable en el historial del SLA.
        Se ejecuta DENTRO de la transacción actual (antes del commit).
        """
        if not ticket or not ticket.sla_policy_id:
            return None # Si el ticket no tiene SLA, no hay nada que auditar

        log = SlaLog(
            ticket_id=ticket.id,
            policy_id=ticket.sla_policy_id,
            actor_id=actor_id,
            event_type=event_type,
            recorded_at=datetime.now(timezone.utc),
            event_metadata=metadata or {}
        )
        db.session.add(log)
        return log