from models.user import User
from utils.db import db
from werkzeug.security import generate_password_hash

class AdminService:
    @staticmethod
    def get_all_users():
        # Traemos todos los usuarios ordenados por fecha de creación
        users = User.query.order_by(User.created_at.desc()).all()
        return {"users": [u.to_dict() for u in users]}, 200

    @staticmethod
    def update_user_by_admin(target_user_id, data):
        user = User.query.get(target_user_id)
        if not user:
            return {"error": "Usuario no encontrado"}, 404

        # Actualizar campos permitidos
        if 'username' in data: user.username = data['username']
        if 'email' in data: user.email = data['email']
        if 'phone' in data: user.phone = data['phone']
        if 'role' in data: user.role = data['role']
        if 'is_active' in data: user.is_active = data['is_active']

        # Mantenemos tu lógica original por si decides mandar la contraseña por aquí
        if 'new_password' in data and data['new_password']:
            user.password_hash = generate_password_hash(data['new_password'])

        db.session.commit()
        return {"message": "Usuario actualizado con éxito", "user": user.to_dict()}, 200

    @staticmethod
    def delete_user(target_user_id):
        user = User.query.get(target_user_id)
        if not user:
            return {"error": "Usuario no encontrado"}, 404
            
        # 🛡️ SOFT DELETE: En lugar de borrarlo, lo inhabilitamos.
        # Esto evita que los tickets y el historial queden "huérfanos" y rompan el sistema.
        user.is_active = False
        db.session.commit()
        return {"message": "Usuario inhabilitado correctamente. Mantiene su historial de tickets."}, 200

    @staticmethod
    def reset_user_password(target_user_id, data):
        user = User.query.get(target_user_id)
        if not user:
            return {"error": "Usuario no encontrado"}, 404
        
        new_password = data.get('new_password')
        if not new_password:
            return {"error": "Se requiere la nueva contraseña"}, 400
            
        user.password_hash = generate_password_hash(new_password)
        db.session.commit()
        return {"message": "Contraseña reseteada exitosamente"}, 200