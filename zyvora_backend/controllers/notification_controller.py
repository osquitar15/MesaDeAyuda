from flask import request
from flask_jwt_extended import get_jwt_identity
from services.notification_service import NotificationService

class NotificationController:
    @staticmethod
    def get_my_notifications():
        current_user_id = get_jwt_identity()
        
        # 🚀 Extracción segura de Query Parameters con fallbacks
        unread_only = request.args.get('unread_only', 'false').lower() == 'true'
        try:
            # Si el cliente inyecta un límite absurdo, lo topamos por seguridad
            limit_param = int(request.args.get('limit', 20))
            limit = min(limit_param, 50) 
        except ValueError:
            limit = 20
            
        response, status_code = NotificationService.get_user_notifications(current_user_id, unread_only, limit)
        return response, status_code

    @staticmethod
    def mark_read(notification_id):
        current_user_id = get_jwt_identity()
        response, status_code = NotificationService.mark_as_read(notification_id, current_user_id)
        return response, status_code

    @staticmethod
    def mark_all_read():
        # Nuevo endpoint de controlador para la acción masiva
        current_user_id = get_jwt_identity()
        response, status_code = NotificationService.mark_all_as_read(current_user_id)
        return response, status_code