import logging
from models.ticket import Ticket
from models.notification import Notification
from models.user import User
from models.ticket_history import TicketHistory
from utils.db import db

# Logger dedicado para el servicio
logger = logging.getLogger(__name__)

class SlaAlertService:
    @staticmethod
    def escalate_breached_ticket(ticket_id, metric_type):
        ticket = Ticket.query.get(ticket_id)
        if not ticket:
            logger.warning(f"⚠️ Intento de escalar SLA para un ticket inexistente (ID: {ticket_id})")
            return False
            
        # --- 🚀 1. ESCALAMIENTO CON TRAZABILIDAD ---
        # Corregido: Usamos 'system_priority' según la nueva arquitectura del modelo
        current_priority = ticket.system_priority
        
        if current_priority != 'urgente':
            ticket.system_priority = 'urgente'
            
            # Buscamos un admin real de forma segura. Si no hay técnicos ni admins, 
            # en un sistema Enterprise real deberías tener un usuario "System" (ID fijo documentado).
            # Por ahora, aseguramos que no use un ID inventado.
            actor_id = ticket.tech_id
            if not actor_id:
                admin = User.query.filter_by(role='admin').first()
                if admin:
                    actor_id = admin.id
                else:
                    logger.error(f"❌ CRÍTICO: No hay admins ni técnicos para asignar al historial del ticket {ticket.id}")
                    # Dependiendo de tus reglas de BD, si user_id es NOT NULL, esto fallará.
                    # Se asigna None preventivamente para que falle a nivel de ORM y sea atrapado por el Scheduler.
                    actor_id = None 
            
            if actor_id:
                history_entry = TicketHistory(
                    ticket_id=ticket.id,
                    user_id=actor_id, 
                    action='escalamiento_sla_automatico', 
                    old_value=current_priority,
                    new_value='urgente'
                )
                db.session.add(history_entry)

        # --- 🚀 2. GENERAR NOTIFICACIONES ---
        titulo = f"🚨 SLA Vencido: {metric_type}"
        mensaje = f"El ticket #{ticket.id} ha incumplido su tiempo límite. Prioridad escalada a URGENTE."
        
        usuarios_a_notificar = []
        
        # Si tiene técnico asignado, se le notifica a él. Si no, a los administradores.
        if ticket.tech_id:
            usuarios_a_notificar.append(ticket.tech_id)
        else:
            admins = User.query.filter_by(role='admin').all()
            usuarios_a_notificar.extend([admin.id for admin in admins])

        for uid in usuarios_a_notificar:
            notificacion = Notification(
                user_id=uid,
                ticket_id=ticket.id,
                title=titulo,
                message=mensaje
            )
            db.session.add(notificacion)
            
        logger.info(f"🔔 [ALERTA SLA] Ticket {ticket.id} escalado a Urgente. Notificaciones a usuarios: {usuarios_a_notificar}")
        
        return True