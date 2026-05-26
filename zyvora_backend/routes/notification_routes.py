from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request
from services.notification_service import NotificationService

notification_bp = Blueprint('notifications', __name__)

def extract_user_id():
    """Helper para extraer y castear el user_id del JWT sin importar su formato original"""
    identity = get_jwt_identity()
    if isinstance(identity, dict):
        return int(identity.get('id', identity.get('user_id')))
    return int(identity) # Si es un String o Integer, lo forzamos a int seguro.

@notification_bp.route('/', methods=['GET'])
@jwt_required()
def get_notifications():
    """Obtiene el historial de notificaciones y el contador unread."""
    user_id = extract_user_id()
    unread_only = request.args.get('unread_only', 'false').lower() == 'true'
    limit = request.args.get('limit', 20, type=int)
    
    response, status = NotificationService.get_user_notifications(user_id, unread_only, limit)
    return jsonify(response), status

# 🚨 FIX APLICADO: Manejo explícito de OPTIONS y verificación JWT manual para evitar el bloqueo CORS
@notification_bp.route('/<int:notification_id>/read', methods=['PATCH'], strict_slashes=False)
@jwt_required()
def mark_as_read(notification_id):
    user_id = extract_user_id()
    response, status = NotificationService.mark_as_read(notification_id, user_id)
    return jsonify(response), status

@notification_bp.route('/read-all', methods=['PATCH'], strict_slashes=False)
@jwt_required()
def mark_all_as_read():
    user_id = extract_user_id()
    response, status = NotificationService.mark_all_as_read(user_id)
    return jsonify(response), status

@notification_bp.route('/test-socket', methods=['GET'])
@jwt_required()
def test_realtime_socket():
    """Endpoint temporal para probar los sockets desde el mismo proceso web"""
    user_id = extract_user_id()
    
    NotificationService.create_notification(
        user_id=user_id,
        title="WebSocket Activo 🚀",
        message="¡La conexión en tiempo real está funcionando perfectamente!",
        type="SYSTEM_TEST",
        severity="success"
    )
    return jsonify({"message": "Disparado hacia el socket"})