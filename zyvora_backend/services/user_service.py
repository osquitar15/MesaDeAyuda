from models.user import User
from utils.db import db
from werkzeug.security import generate_password_hash, check_password_hash

class UserService:
    @staticmethod
    def update_profile(user_id, data):
        user = User.query.get(user_id)
        if not user:
            return {"error": "Usuario no encontrado"}, 404

        # Validar si el nuevo correo ya existe en otro usuario
        new_email = data.get('email')
        if new_email and new_email != user.email:
            existing_user = User.query.filter_by(email=new_email).first()
            if existing_user:
                return {"error": "Este correo ya está en uso"}, 400
            user.email = new_email

        # Actualizar datos
        if data.get('username'):
            user.username = data.get('username')
        if 'phone' in data: # Usamos 'in' porque puede venir vacío
            user.phone = data.get('phone')

        db.session.commit()
        return {"message": "Perfil actualizado", "user": user.to_dict()}, 200

    @staticmethod
    def change_password(user_id, data):
        user = User.query.get(user_id)
        current_password = data.get('current_password')
        new_password = data.get('new_password')

        if not current_password or not new_password:
            return {"error": "Faltan datos"}, 400

        # Verificar contraseña actual
        if not check_password_hash(user.password_hash, current_password):
            return {"error": "La contraseña actual es incorrecta"}, 401

        # Guardar nueva contraseña
        user.password_hash = generate_password_hash(new_password)
        db.session.commit()
        return {"message": "Contraseña actualizada exitosamente"}, 200