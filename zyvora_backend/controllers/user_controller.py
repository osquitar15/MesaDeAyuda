from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from services.profile_service import ProfileService
from services.user_service import UserService  # Mantenemos el que ya tenías para change_password
from services.security_service import SecurityService
from flask import send_from_directory, current_app
import os
@jwt_required()
def get_profile():
    current_user_id = get_jwt_identity()
    response, status = ProfileService.get_profile(current_user_id)
    return jsonify(response), status

@jwt_required()
def update_profile():
    current_user_id = get_jwt_identity()
    data = request.get_json()
    response, status = ProfileService.update_profile(current_user_id, data)
    return jsonify(response), status

@jwt_required()
def upload_avatar():
    current_user_id = get_jwt_identity()
    
    # 🛡️ VALIDACIÓN CAPA HTTP: Asegurar que viene un archivo
    if 'avatar' not in request.files:
        return jsonify({"error": "No se encontró el archivo de imagen (key: 'avatar') en la petición"}), 400
    
    file = request.files['avatar']
    response, status = ProfileService.upload_avatar(current_user_id, file)
    return jsonify(response), status

@jwt_required()
def change_password():
    current_user_id = get_jwt_identity()
    data = request.get_json()
    response, status = SecurityService.change_password_enterprise(current_user_id, data)
    return jsonify(response), status

@jwt_required()
def get_security_dashboard():
    current_user_id = get_jwt_identity()
    response, status = SecurityService.get_security_dashboard(current_user_id)
    return jsonify(response), status

@jwt_required()
def revoke_all_sessions():
    current_user_id = get_jwt_identity()
    response, status = SecurityService.revoke_all_sessions(current_user_id)
    return jsonify(response), status

def serve_avatar(filename):
    avatars_dir = os.path.join(current_app.config['UPLOAD_FOLDER'], 'avatars')
    return send_from_directory(avatars_dir, filename)