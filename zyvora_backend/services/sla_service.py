from datetime import datetime, timezone
from utils.db import db
from models.sla_audit_log import SlaAuditLog
from models.ticket_metric import TicketMetric

class SLAService:
    
    @staticmethod
    def log_event(ticket_id, event_type, actor_id=None, details=None):
        """Single Source of Truth para auditar qué pasa con el SLA"""
        log = SlaAuditLog(
            ticket_id=ticket_id,
            event_type=event_type,
            timestamp=datetime.now(timezone.utc),
            actor_id=actor_id,
            details=details
        )
        db.session.add(log)

    @staticmethod
    def pause_sla(ticket, actor_id=None):
        """Pausa el reloj del SLA si no estaba ya pausado"""
        last_log = SlaAuditLog.query.filter_by(ticket_id=ticket.id).order_by(SlaAuditLog.timestamp.desc()).first()
        
        if last_log and last_log.event_type == 'PAUSED':
            return

        SLAService.log_event(ticket.id, 'PAUSED', actor_id, "SLA Clock Paused (Waiting on Customer)")

    @staticmethod
    def resume_sla(ticket, actor_id=None):
        """Reanuda el SLA, calcula el tiempo perdido y desplaza las fechas límite"""
        last_log = SlaAuditLog.query.filter_by(ticket_id=ticket.id).order_by(SlaAuditLog.timestamp.desc()).first()
        
        if not last_log or last_log.event_type != 'PAUSED':
            return

        now = datetime.now(timezone.utc)
        
        pause_start_time = last_log.timestamp
        if pause_start_time.tzinfo is None:
            pause_start_time = pause_start_time.replace(tzinfo=timezone.utc)

        pause_duration = now - pause_start_time
        pause_mins = int(pause_duration.total_seconds() / 60)

        if ticket.resolution_due_at:
            if ticket.resolution_due_at.tzinfo is None:
                ticket.resolution_due_at = ticket.resolution_due_at.replace(tzinfo=timezone.utc)
            ticket.resolution_due_at += pause_duration
            
        if hasattr(ticket, 'first_response_due_at') and getattr(ticket, 'first_response_due_at') and not getattr(ticket, 'first_response_at', None):
             if ticket.first_response_due_at.tzinfo is None:
                ticket.first_response_due_at = ticket.first_response_due_at.replace(tzinfo=timezone.utc)
             ticket.first_response_due_at += pause_duration

        metric = ticket.metric
        if not metric:
            metric = TicketMetric(ticket_id=ticket.id)
            db.session.add(metric)
        
        metric.total_pause_time_mins = (metric.total_pause_time_mins or 0) + pause_mins
        SLAService.log_event(ticket.id, 'RESUMED', actor_id, f"SLA Clock Resumed. Total paused: {pause_mins} mins")

    # 👇 AQUÍ ESTÁN LAS NUEVAS FUNCIONES, CORRECTAMENTE INDENTADAS DENTRO DE LA CLASE 👇

    @staticmethod
    def record_first_response(ticket):
        """Congela la métrica de Primera Respuesta (MTTA)"""
        print(f"🛑 DEBUG SLA MTTA: Evaluando Ticket ID {ticket.id}")
        print(f"🛑 DEBUG SLA MTTA: Due_At = {ticket.first_response_due_at}")
        print(f"🛑 DEBUG SLA MTTA: At = {ticket.first_response_at}")
        
        if not ticket.first_response_due_at or not ticket.first_response_at:
            print("🛑 DEBUG SLA MTTA: Saliendo porque falta fecha Due_At o At")
            return

        print("🛑 DEBUG SLA MTTA: Procesando cálculo y guardando...")
        """Congela la métrica de Primera Respuesta (MTTA)"""
        if not ticket.first_response_due_at or not ticket.first_response_at:
            return

        metric = ticket.metric
        if not metric:
            metric = TicketMetric(ticket_id=ticket.id)
            db.session.add(metric)

        fr_at = ticket.first_response_at
        if fr_at.tzinfo is None:
            fr_at = fr_at.replace(tzinfo=timezone.utc)
            
        due_at = ticket.first_response_due_at
        if due_at.tzinfo is None:
            due_at = due_at.replace(tzinfo=timezone.utc)

        metric.first_response_breached = fr_at > due_at
        
        # 2. Calcular tiempo real en minutos (MTTA)
        # 🛑 FIX: Estandarizar created_at a UTC
        created_at = ticket.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
            
        delta = fr_at - created_at
        metric.time_to_first_response_mins = int(delta.total_seconds() / 60)
        
        SLAService.log_event(ticket.id, 'COMPLETED_FIRST_RESPONSE', details=f"First response. Breached: {metric.first_response_breached}")

    @staticmethod
    def record_resolution(ticket):
        """Congela la métrica de Resolución (MTTR) deduciendo tiempos de pausa"""
        if not ticket.resolution_due_at or not ticket.resolved_at:
            return

        metric = ticket.metric
        if not metric:
            metric = TicketMetric(ticket_id=ticket.id)
            db.session.add(metric)

        res_at = ticket.resolved_at
        if res_at.tzinfo is None:
            res_at = res_at.replace(tzinfo=timezone.utc)
            
        due_at = ticket.resolution_due_at
        if due_at.tzinfo is None:
            due_at = due_at.replace(tzinfo=timezone.utc)

        metric.resolution_breached = res_at > due_at
        
        # 2. Calcular tiempo neto (Restando el tiempo que estuvo pausado)
        # 🛑 FIX: Estandarizar created_at a UTC
        created_at = ticket.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
            
        delta = res_at - created_at
        total_mins = int(delta.total_seconds() / 60)

        net_mins = total_mins - (metric.total_pause_time_mins or 0)
        
        metric.time_to_resolution_mins = max(0, net_mins)
        
        SLAService.log_event(ticket.id, 'COMPLETED_RESOLUTION', details=f"Resolution. Breached: {metric.resolution_breached}. Net time: {net_mins}m")