import logging
from utils.socketio import socketio

logger = logging.getLogger(__name__)

class RealtimeService:
    """
    Servicio centralizado (Event Dispatcher) para emitir eventos WebSocket.
    Mantiene la lógica de WebSockets desacoplada de los controladores REST.
    """

    @staticmethod
    def emit_user_notification(user_id, notification_data):
        """
        Emite una notificación en tiempo real a la sala privada de un usuario.
        """
        room_name = f"user_{user_id}"
        event_name = 'new_notification'
        
        try:
            socketio.emit(event_name, notification_data, to=room_name)
            logger.info(f"📡 Realtime Dispatch: Evento '{event_name}' emitido a {room_name}")
        except Exception as e:
            logger.error(f"⚠️ Error emitiendo WS para {room_name}: {str(e)}")

    # 🚀 -------------------------------------------------------------
    # NUEVOS MÉTODOS DE LA FASE 5 QUE FALTABAN (TICKET ROOMS)
    # ----------------------------------------------------------------
    
    @staticmethod
    def emit_ticket_comment(ticket_id, comment_data):
        """Emite una señal de nuevo comentario a la sala del ticket."""
        room_name = f"ticket_{ticket_id}"
        try:
            socketio.emit('new_comment', comment_data, to=room_name)
            print(f"💬 Realtime Dispatch: Señal de comentario emitida a {room_name}")
        except Exception as e:
            print(f"⚠️ Error emitiendo comentario WS para {room_name}: {str(e)}")

    @staticmethod
    def emit_ticket_update(ticket_id, ticket_data):
        """Notifica cambios de estado o prioridad a quienes estén viendo el ticket."""
        room_name = f"ticket_{ticket_id}"
        try:
            socketio.emit('ticket_updated', ticket_data, to=room_name)
            print(f"🔄 Realtime Dispatch: Actualización de ticket emitida a {room_name}")
        except Exception as e:
            print(f"⚠️ Error emitiendo actualización WS para {room_name}: {str(e)}")
