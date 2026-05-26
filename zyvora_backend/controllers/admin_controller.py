from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models.user import User
from services.admin_service import AdminService

# Función auxiliar (Helper) para verificar si es Admin
def check_is_admin():
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)
    return user and user.role == 'admin'

@jwt_required()
def get_users():
    if not check_is_admin(): return jsonify({"error": "Acceso denegado. Solo administradores."}), 403
    response, status_code = AdminService.get_all_users()
    return jsonify(response), status_code

@jwt_required()
def manage_user(user_id):
    if not check_is_admin(): return jsonify({"error": "Acceso denegado."}), 403
    
    if request.method == 'PUT':
        data = request.get_json()
        response, status_code = AdminService.update_user_by_admin(user_id, data)
        return jsonify(response), status_code
        
    elif request.method == 'DELETE':
        response, status_code = AdminService.delete_user(user_id)
        return jsonify(response), status_code

@jwt_required()
def reset_user_password_admin(user_id):
    if not check_is_admin(): return jsonify({"error": "Acceso denegado."}), 403
    data = request.get_json()
    response, status_code = AdminService.reset_user_password(user_id, data)
    return jsonify(response), status_code