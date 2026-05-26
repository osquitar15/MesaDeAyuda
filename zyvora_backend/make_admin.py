from app import create_app
from utils.db import db
from models.user import User

app = create_app()

with app.app_context():
    # 1. Buscamos tu usuario por el correo
    mi_usuario = User.query.filter_by(email="oscar.aguilar1511@gmail.com").first()
    
    if mi_usuario:
        # 2. Le cambiamos el rol
        mi_usuario.role = 'admin'
        
        # 3. Guardamos los cambios en la base de datos
        db.session.commit()
        print(f"¡Éxito! El usuario {mi_usuario.username} ahora es ADMIN 👑")
    else:
        print("Error: No se encontró ningún usuario con ese correo.")