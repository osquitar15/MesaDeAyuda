from app import create_app
from utils.db import db
from models.sla_policy import SlaPolicy

def seed_sla_policies():
    app = create_app()
    
    with app.app_context():
        # 1. Limpieza de seguridad: Borramos todo en la tabla SLA para evitar conflictos
        print("🧹 Limpiando tabla de políticas SLA antiguas...")
        db.session.query(SlaPolicy).delete()
        db.session.commit()

        # 2. Creamos las políticas EXPLICANDO cada campo (incluido is_active=True)
        policies = [
            SlaPolicy(name="SLA Estándar - Baja", priority="baja", first_response_time_minutes=1440, resolution_time_minutes=4320, is_active=True),
            SlaPolicy(name="SLA Estándar - Media", priority="media", first_response_time_minutes=240, resolution_time_minutes=1440, is_active=True),
            SlaPolicy(name="SLA Prioritario - Alta", priority="alta", first_response_time_minutes=60, resolution_time_minutes=480, is_active=True),
            SlaPolicy(name="SLA Crítico - Urgente", priority="urgente", first_response_time_minutes=15, resolution_time_minutes=120, is_active=True)
        ]

        # 3. Usamos add_all (Ciclo de vida normal del ORM)
        db.session.add_all(policies)
        db.session.commit()
        
        print("✅ Políticas SLA base (con is_active=True) insertadas exitosamente.")
        
        # 4. Verificación final
        count = SlaPolicy.query.count()
        print(f"📊 Total de políticas en BD: {count}")

if __name__ == '__main__':
    seed_sla_policies()