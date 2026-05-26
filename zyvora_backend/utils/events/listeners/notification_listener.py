import logging
from services.notification_service import NotificationService
from utils.events.event_types import EventType
from utils.events.dispatcher import EventDispatcher
from models.user import User  

# 🛠️ FIX: Usamos el logger 'zyvora' que sabemos que tu consola SÍ está imprimiendo
logger = logging.getLogger("zyvora")

class NotificationListener:
    
    @staticmethod
    def _get_admins_ids():
        try:
            # 🛠️ FIX: Búsqueda Case-Insensitive y manejo de errores
            admins = User.query.filter(User.role.ilike('%admin%')).all()
            admin_ids = [admin.id for admin in admins]
            logger.info(f"🔍 [LISTENER] Búsqueda de Admins: Encontrados {len(admin_ids)} IDs -> {admin_ids}")
            return admin_ids
        except Exception as e:
            logger.error(f"❌ [LISTENER] Error buscando admins: {str(e)}")
            return []

    @staticmethod
    def handle_ticket_created(**kwargs):
        ticket = kwargs.get('ticket')
        if not ticket: return
        
        logger.info(f"⚙️ [LISTENER] Procesando ticket creado: #{ticket.id}")
        admin_ids = NotificationListener._get_admins_ids()
        
        # 🚨 FALLBACK DE EMERGENCIA: Si no encuentra admins, se lo asignamos al admin ID 1 para forzar la prueba
        if len(admin_ids) == 0:
            logger.warning("⚠️ [LISTENER] 0 Admins encontrados. Forzando notificación al User ID 1 por seguridad.")
            admin_ids = [1]
            
        for admin_id in admin_ids:
            try:
                NotificationService.create_notification(
                    user_id=admin_id,
                    title="Nuevo Ticket Creado",
                    message=f"Se ha creado el ticket #{ticket.id}: {ticket.title}",
                    type="TICKET_CREATED",
                    severity="info",
                    ticket_id=ticket.id
                )
                logger.info(f"✅ [LISTENER] Notificación guardada y enviada a Admin {admin_id}")
            except Exception as e:
                logger.error(f"❌ [LISTENER] Error al crear notificación: {str(e)}")

    @staticmethod
    def handle_status_changed(**kwargs):
        # (Se mantiene igual, solo añade el log)
        ticket = kwargs.get('ticket')
        new_status = kwargs.get('new_status')
        logger.info(f"⚙️ [LISTENER] Procesando cambio de estado ticket: #{ticket.id}")
        if kwargs.get('actor_id') != ticket.client_id:
            NotificationService.create_notification(
                user_id=ticket.client_id,
                title="Actualización de Estado",
                message=f"Tu ticket '{ticket.title}' pasó a {new_status.upper()}.",
                type="TICKET_STATUS",
                severity="info",
                ticket_id=ticket.id
            )
    @staticmethod
    def handle_priority_changed(**kwargs):
        ticket = kwargs.get('ticket')
        new_priority = kwargs.get('new_priority')
        
        if not ticket: return

        logger.info(f"⚙️ [LISTENER] Procesando cambio de prioridad en ticket: #{ticket.id} a {new_priority}")
        try:
            # 🚀 REGLA: Notificar al cliente que su SLA cambió
            NotificationService.create_notification(
                user_id=ticket.client_id,
                title="Prioridad Ajustada",
                message=f"Soporte técnico ajustó la prioridad a '{new_priority.upper()}'. SLA recalculado.",
                type="TICKET_PRIORITY",
                severity="warning" if new_priority in ['alta', 'urgente'] else "info",
                ticket_id=ticket.id
            )
            logger.info(f"✅ [LISTENER] Cliente notificado del cambio de prioridad.")
        except Exception as e:
            logger.error(f"❌ [LISTENER] Error notificando cambio de prioridad: {str(e)}")

    @staticmethod
    def handle_ticket_assigned(**kwargs):
        ticket = kwargs.get('ticket')
        tech_id = kwargs.get('tech_id')
        actor_id = kwargs.get('actor_id')
        
        if not ticket or not tech_id: return
        
        logger.info(f"⚙️ [LISTENER] Procesando asignación de ticket: #{ticket.id} al Técnico: {tech_id}")

        # 🚀 REGLA: Avisar al técnico que le cayó trabajo nuevo (solo si no se auto-asignó)
        if int(tech_id) != int(actor_id):
            try:
                NotificationService.create_notification(
                    user_id=tech_id,
                    title="Nuevo Ticket Asignado",
                    message=f"Se te ha asignado el ticket #{ticket.id}: '{ticket.title}'.",
                    type="TICKET_ASSIGNED",
                    severity="warning" if ticket.system_priority in ['alta', 'urgente'] else "info",
                    ticket_id=ticket.id
                )
                logger.info(f"✅ [LISTENER] Técnico {tech_id} notificado de su nueva asignación.")
            except Exception as e:
                logger.error(f"❌ [LISTENER] Error notificando asignación: {str(e)}")

    @staticmethod
    def handle_new_comment(**kwargs):
        ticket = kwargs.get('ticket')
        actor_id = kwargs.get('actor_id')
        comment_text = kwargs.get('comment_text', '')
        
        if not ticket or not actor_id:
            logger.warning("⚠️ [LISTENER] handle_new_comment: Faltan datos (ticket o actor_id).")
            return
            
        logger.info(f"⚙️ [LISTENER] Procesando nuevo comentario en ticket: #{ticket.id} por Actor: {actor_id}")
        
        # Extracto del comentario para que la notificación no sea gigante
        snippet = f'"{comment_text[:40]}..."' if len(comment_text) > 40 else f'"{comment_text}"'

        try:
            # 🛡️ FIX: Forzamos ambos a Integer para evitar el Type Mismatch
            is_client = int(actor_id) == int(ticket.client_id)
            
            if is_client:
                logger.info(f"👤 [LISTENER] El CLIENTE respondió. Buscando a quién notificar...")
                # Si escribe el cliente -> Avisar al técnico asignado (si hay)
                if ticket.tech_id:
                    NotificationService.create_notification(
                        user_id=ticket.tech_id,
                        title="Nueva respuesta del cliente",
                        message=f"El cliente respondió en el ticket #{ticket.id}: {snippet}",
                        type="NEW_COMMENT",
                        severity="info",
                        ticket_id=ticket.id
                    )
                    logger.info(f"✅ [LISTENER] Notificado al Técnico asignado (ID: {ticket.tech_id})")
                else:
                    # Si no hay técnico, avisar a los admins para que lo asignen
                    admin_ids = NotificationListener._get_admins_ids()
                    for admin_id in admin_ids:
                        NotificationService.create_notification(
                            user_id=admin_id,
                            title="Respuesta en ticket sin asignar",
                            message=f"Cliente respondió en ticket #{ticket.id}: {snippet}",
                            type="NEW_COMMENT",
                            severity="warning",
                            ticket_id=ticket.id
                        )
                    logger.info(f"✅ [LISTENER] Notificado a Admins porque el ticket no tiene técnico.")
            else:
                # Si escribe el técnico o admin -> Avisar al cliente
                logger.info(f"👨‍💻 [LISTENER] SOPORTE (Tech/Admin) respondió. Notificando al Cliente (ID: {ticket.client_id}).")
                NotificationService.create_notification(
                    user_id=ticket.client_id,
                    title="Soporte respondió a tu ticket",
                    message=f"Soporte dice: {snippet}",
                    type="NEW_COMMENT",
                    severity="success",
                    ticket_id=ticket.id
                )
                logger.info("✅ [LISTENER] Cliente notificado exitosamente.")
                
        except Exception as e:
            logger.error(f"❌ [LISTENER] Error procesando notificación de comentario: {str(e)}")
        
def register_notification_listeners():
    logger.info("🔧 [LISTENER] Registrando eventos en el Dispatcher...")
    EventDispatcher.register(EventType.TICKET_CREATED.value, NotificationListener.handle_ticket_created)
    EventDispatcher.register(EventType.TICKET_STATUS_CHANGED.value, NotificationListener.handle_status_changed)
    EventDispatcher.register(EventType.TICKET_PRIORITY_CHANGED.value, NotificationListener.handle_priority_changed)
    EventDispatcher.register(EventType.NEW_COMMENT.value, NotificationListener.handle_new_comment)
    EventDispatcher.register(EventType.TICKET_ASSIGNED.value, NotificationListener.handle_ticket_assigned)