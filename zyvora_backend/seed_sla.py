from app import create_app
from utils.db import db
from models.sla_policy import SlaPolicy

def seed_sla_policies():
    app = create_app()
    
    with app.app_context():
        if SlaPolicy.query.count() > 0:
            print("⚠️ Las políticas SLA ya están inicializadas en la base de datos.")
            return

        policies = [
            SlaPolicy(name="SLA Estándar - Baja", priority="baja", first_response_time_minutes=1440, resolution_time_minutes=4320),
            SlaPolicy(name="SLA Estándar - Media", priority="media", first_response_time_minutes=240, resolution_time_minutes=1440),
            SlaPolicy(name="SLA Prioritario - Alta", priority="alta", first_response_time_minutes=60, resolution_time_minutes=480),
            SlaPolicy(name="SLA Crítico - Urgente", priority="urgente", first_response_time_minutes=15, resolution_time_minutes=120)
        ]

        db.session.bulk_save_objects(policies)
        db.session.commit()
        
        print("✅ Políticas SLA base insertadas exitosamente.")

if __name__ == '__main__':
    seed_sla_policies()