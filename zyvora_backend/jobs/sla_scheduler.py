import time
import uuid
import logging
from datetime import datetime, timezone
from flask import g
from utils.db import db
from models.ticket import Ticket
from models.ticket_metric import TicketMetric
from models.sla_audit_log import SlaAuditLog
from services.sla_service import SLAService
from services.sla_alert_service import SlaAlertService
from services.notification_service import NotificationService

# 🛠️ FIX: Usar nuestro logger estructurado enterprise
zyvora_logger = logging.getLogger('zyvora')

def check_sla_breaches(app):
    with app.app_context():
        # 1. Iniciar Telemetría del Cron
        start_time = time.time()
        job_trace_id = f"cron-sla-{uuid.uuid4().hex[:8]}"
        g.request_id = job_trace_id  # Magia: El JSON Formatter leerá esto
        
        stats = {
            "fr_processed": 0,
            "res_processed": 0,
            "errors": 0
        }

        now = datetime.now(timezone.utc)
        paused_statuses = ['en_espera_cliente', 'en_espera_tercero']
        completed_statuses = ['resuelto', 'cerrado']
        excluded_statuses = paused_statuses + completed_statuses

        try:
            # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            # 1. BUSCAR INCUMPLIMIENTOS DE PRIMERA RESPUESTA
            # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            tickets_fr_breached = Ticket.query.outerjoin(TicketMetric).filter(
                Ticket.first_response_at.is_(None),
                Ticket.first_response_due_at <= now,
                Ticket.status.notin_(excluded_statuses),
                db.or_(TicketMetric.id.is_(None), TicketMetric.first_response_breached == False)
            ).all()

            for ticket in tickets_fr_breached:
                try:
                    metric = ticket.metric
                    if not metric:
                        metric = TicketMetric(ticket_id=ticket.id)
                        db.session.add(metric)
                    metric.first_response_breached = True
                    
                    SLAService.log_event(
                        ticket_id=ticket.id,
                        event_type='BREACHED_FIRST_RESPONSE',
                        actor_id=None,
                        details="SLA Primera Respuesta detectado como vencido por el sistema."
                    )
                    
                    SlaAlertService.escalate_breached_ticket(ticket.id, "PRIMERA RESPUESTA")
                    db.session.commit()
                    
                    stats["fr_processed"] += 1
                    
                    if ticket.tech_id:
                        NotificationService.create_notification(
                            user_id=ticket.tech_id,
                            title="🚨 SLA Primera Respuesta Vencido",
                            message=f"El ticket TKT-{ticket.id} ha vencido su tiempo máximo de primera respuesta.",
                            type="SLA_FR_BREACHED",
                            severity="warning",
                            ticket_id=ticket.id
                        )
                except Exception as e:
                    db.session.rollback()
                    stats["errors"] += 1
                    zyvora_logger.error(
                        "Error procesando SLA 1ra Respuesta",
                        extra={"ticket_id": ticket.id, "error_detail": str(e)},
                        exc_info=True
                    )

            # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            # 2. BUSCAR INCUMPLIMIENTOS DE RESOLUCIÓN
            # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            tickets_res_breached = Ticket.query.outerjoin(TicketMetric).filter(
                Ticket.resolved_at.is_(None),
                Ticket.resolution_due_at <= now,
                Ticket.status.notin_(excluded_statuses),
                db.or_(TicketMetric.id.is_(None), TicketMetric.resolution_breached == False)
            ).all()

            for ticket in tickets_res_breached:
                try:
                    metric = ticket.metric
                    if not metric:
                        metric = TicketMetric(ticket_id=ticket.id)
                        db.session.add(metric)
                    metric.resolution_breached = True
                    
                    SLAService.log_event(
                        ticket_id=ticket.id,
                        event_type='BREACHED_RESOLUTION',
                        actor_id=None,
                        details="SLA Resolución detectado como vencido por el sistema."
                    )
                    
                    SlaAlertService.escalate_breached_ticket(ticket.id, "RESOLUCIÓN")
                    db.session.commit()
                    
                    stats["res_processed"] += 1
                    
                    if ticket.tech_id:
                        NotificationService.create_notification(
                            user_id=ticket.tech_id,
                            title="🔥 SLA de Resolución Vencido",
                            message=f"El ticket TKT-{ticket.id} no fue resuelto a tiempo. Acción inmediata requerida.",
                            type="SLA_RES_BREACHED",
                            severity="critical",
                            ticket_id=ticket.id
                        )
                except Exception as e:
                    db.session.rollback()
                    stats["errors"] += 1
                    zyvora_logger.error(
                        "Error procesando SLA Resolución",
                        extra={"ticket_id": ticket.id, "error_detail": str(e)},
                        exc_info=True
                    )

            # 3. Finalizar Telemetría y emitir reporte del Batch
            execution_time_ms = round((time.time() - start_time) * 1000, 2)
            
            # Solo logueamos si realmente hizo algo o si tardó mucho (> 500ms)
            # Para evitar saturar los logs de producción cada minuto si no hay SLAs vencidos.
            if stats["fr_processed"] > 0 or stats["res_processed"] > 0 or stats["errors"] > 0 or execution_time_ms > 500:
                zyvora_logger.info(
                    "SLA Scheduler Batch Completed",
                    extra={
                        "execution_time_ms": execution_time_ms,
                        "stats": stats
                    }
                )

        except Exception as main_e:
            db.session.rollback()
            zyvora_logger.critical("Catastrophic error in SLA Scheduler", exc_info=True)