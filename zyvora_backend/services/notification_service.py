import logging
from datetime import datetime, timezone
from models.notification import Notification
from utils.db import db
from utils.socketio import socketio # 🚀 Importación del WebSocket para Broadcasting mantenida

logger = logging.getLogger(__name__)

class NotificationService:
    @staticmethod
    def get_user_notifications(user_id, unread_only=False, limit=20):
        query = Notification.query.filter_by(user_id=user_id)
        
        if unread_only:
            query = query.filter_by(is_read=False)
            
        notificaciones = query.order_by(Notification.created_at.desc()).limit(limit).all()
        
        # 🚀 ENTERPRISE FIX: Añadimos unread_count global para que el frontend sepa
        # exactamente qué número pintar en el Dropdown sin tener que descargar todas las páginas
        unread_count = Notification.query.filter_by(user_id=user_id, is_read=False).count()
        
        return {
            "notifications": [n.serialize() for n in notificaciones],
            "unread_count": unread_count
        }, 200

    @staticmethod
    def create_notification(user_id, title, message, type="SYSTEM", severity="info", ticket_id=None, metadata=None):
        """
        🚀 HARDENING: Creación centralizada con Targeted Broadcasting Realtime.
        (Firma actualizada a los estándares Enterprise del modelo)
        """
        try:
            nueva_notificacion = Notification(
                user_id=user_id,
                title=title,
                message=message,
                type=type,                  # Nuevo campo DB
                severity=severity,          # Nuevo campo DB
                ticket_id=ticket_id,        # Nuevo campo DB (reemplaza 'link' harcodeado)
                metadata_payload=metadata or {} # Nuevo campo DB
            )
            db.session.add(nueva_notificacion)
            db.session.commit()

            payload = nueva_notificacion.serialize()

            # 📡 TARGETED BROADCASTING: Tu lógica de room intacta
            room_name = f"user_{user_id}"
            socketio.emit('new_notification', payload, room=room_name)
            
            logger.info(f"🔔 Notificación guardada en DB y WebSocket emitido a {room_name}")
            return {"message": "Notificación creada y transmitida", "notification": payload}, 201
            
        except Exception as e:
            db.session.rollback()
            logger.error(f"❌ Error al crear y emitir notificación: {str(e)}")
            return {"error": "Error interno al procesar la notificación"}, 500

    @staticmethod
    def mark_as_read(notification_id, user_id):
        notificacion = Notification.query.filter_by(id=notification_id, user_id=user_id).first()
        
        if not notificacion:
            return {"error": "Notificación no encontrada o no autorizada"}, 404
            
        if not notificacion.is_read:
            notificacion.is_read = True
            notificacion.read_at = datetime.now(timezone.utc) # 🚀 Mantenemos tracking de tiempo
            db.session.commit()
            
            # 📡 MULTI-TAB SYNC: Tu lógica impecable se mantiene
            socketio.emit('notification_read_sync', {'id': notification_id}, room=f"user_{user_id}")
            
        return {"message": "Notificación marcada como leída", "notification": notificacion.serialize()}, 200

    @staticmethod
    def mark_all_as_read(user_id):
        try:
            now = datetime.now(timezone.utc)
            
            # 🚀 PERFORMANCE: Se añade read_at al Bulk Update
            updated_count = Notification.query.filter_by(user_id=user_id, is_read=False).update(
                {"is_read": True, "read_at": now}, 
                synchronize_session=False 
            )
            db.session.commit()
            
            # 📡 MULTI-TAB SYNC
            if updated_count > 0:
                socketio.emit('all_notifications_read_sync', {}, room=f"user_{user_id}")
            
            logger.info(f"✅ Se marcaron {updated_count} notificaciones como leídas (Bulk Update)")
            return {"message": f"{updated_count} notificaciones marcadas como leídas"}, 200
            
        except Exception as e:
            db.session.rollback()
            logger.error(f"❌ Error en mark_all_as_read: {str(e)}")
            return {"error": "Error interno al actualizar notificaciones masivas"}, 500