from app import create_app
from utils.db import db
from models.user import User

app = create_app()

with app.app_context():
    # Busca tu correo exactamente como lo registraste
    usuario = User.query.filter_by(email="oscar.aguilar1511@gmail.com").first()
    
    if usuario:
        usuario.role = "admin"
        db.session.commit()
        print(f"✅ ¡ÉXITO! El usuario {usuario.email} ahora es ADMIN absoluto.")
    else:
        print("❌ Error: No se encontró el usuario")