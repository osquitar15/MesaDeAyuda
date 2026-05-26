import os
import uuid
from PIL import Image
from flask import current_app
from models.user import User
from models.user_profile import UserProfile
from utils.db import db

class ProfileService:
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}
    AVATAR_SIZE = (256, 256)

    @staticmethod
    def _allowed_file(filename):
        return '.' in filename and filename.rsplit('.', 1)[1].lower() in ProfileService.ALLOWED_EXTENSIONS

    @staticmethod
    def get_profile(user_id):
        user = User.query.get(user_id)
        if not user:
            return {"error": "Usuario no encontrado"}, 404

        # Lazy Initialization: Si el perfil no existe, lo creamos de forma silenciosa
        if not user.profile:
            user.profile = UserProfile(user_id=user.id)
            db.session.commit()

        return {
            "profile": user.profile.to_dict(), 
            "email": user.email, 
            "role": user.role,
            "username": user.username
        }, 200

    @staticmethod
    def update_profile(user_id, data):
        user = User.query.get(user_id)
        if not user:
            return {"error": "Usuario no encontrado"}, 404

        if not user.profile:
            user.profile = UserProfile(user_id=user.id)

        # Actualizar campos permitidos de UserProfile
        if 'full_name' in data: user.profile.full_name = data['full_name']
        if 'job_title' in data: user.profile.job_title = data['job_title']
        if 'bio' in data: user.profile.bio = data['bio']
        if 'timezone' in data: user.profile.timezone = data['timezone']
        
        # El teléfono y nombre de usuario viven en la tabla User
        if 'phone' in data: user.phone = data['phone']
        if 'username' in data: user.username = data['username']

        db.session.commit()
        return {"message": "Perfil actualizado", "profile": user.profile.to_dict()}, 200

    @staticmethod
    def upload_avatar(user_id, file):
        if not file or file.filename == '':
            return {"error": "No se proporcionó ningún archivo"}, 400

        if not ProfileService._allowed_file(file.filename):
            return {"error": "Formato no permitido. Usa JPG, PNG o WEBP."}, 400

        user = User.query.get(user_id)
        if not user.profile:
            user.profile = UserProfile(user_id=user.id)

        try:
            # 🛡️ SANITIZACIÓN ENTERPRISE CON PILLOW
            image = Image.open(file)
            image.verify() # Lee los magic bytes para confirmar que ES una imagen real
            
            # verify() cierra el puntero del archivo, hay que reiniciarlo
            file.seek(0)
            image = Image.open(file)

            # Convertir a RGB por si es un PNG con transparencia (para evitar errores al guardar WebP)
            if image.mode in ("RGBA", "P"):
                image = image.convert("RGB")

            # Mantener la relación de aspecto y redimensionar/recortar
            image.thumbnail(ProfileService.AVATAR_SIZE)

            # Generar nombre único inmutable
            filename = f"avatar_{user_id}_{uuid.uuid4().hex[:8]}.webp"
            
            # Crear directorio si no existe
            avatars_dir = os.path.join(current_app.config['UPLOAD_FOLDER'], 'avatars')
            os.makedirs(avatars_dir, exist_ok=True)
            
            filepath = os.path.join(avatars_dir, filename)

            # Guardar comprimido
            image.save(filepath, format="WEBP", quality=85)

            # Limpiar basura: Borrar el avatar anterior si existía para ahorrar espacio en disco
            if user.profile.avatar_url:
                old_avatar_path = os.path.join(current_app.config['UPLOAD_FOLDER'], user.profile.avatar_url)
                if os.path.exists(old_avatar_path):
                    os.remove(old_avatar_path)

            # Guardar ruta en BD
            user.profile.avatar_url = f"avatars/{filename}"
            db.session.commit()

            return {"message": "Avatar actualizado exitosamente", "avatar_url": user.profile.avatar_url}, 200

        except Exception as e:
            print(f"🚨 [UPLOAD ERROR]: {e}", flush=True)
            return {"error": "El archivo está corrupto o contiene código malicioso oculto"}, 400