from app import create_app
from utils.db import db
from models.sla_policy import SlaPolicy

app = create_app()

with app.app_context():
    # Buscamos todas las políticas que insertaste
    policies = SlaPolicy.query.all()
    
    if policies:
        print(f"🛠️ Encontradas {len(policies)} políticas. Reparando campo is_active...")
        for p in policies:
            p.is_active = True  # Forzamos a True
            
        db.session.commit()
        print("✅ Políticas reparadas con éxito. Ya están activas.")
    else:
        print("⚠️ No hay políticas en la base de datos.")