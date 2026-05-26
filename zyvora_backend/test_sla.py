from app import create_app
from utils.db import db
from models.ticket import Ticket
from models.sla_policy import SlaPolicy
from datetime import datetime, timezone, timedelta

app = create_app()

with app.app_context():
    # 1. Asegúrate de que exista una política de prueba
    # Si no tienes, crea una rápida o usa una existente
    policy = SlaPolicy.query.first()
    
    # 2. Crea un ticket que YA nació vencido (hace 5 minutos)
    hace_60_minutos = datetime.now(timezone.utc) - timedelta(minutes=60)
    
    ticket_vencido = Ticket(
        title="Ticket de Prueba SLA",
        description="Este ticket debe escalar a urgente",
        priority="baja",  # Empezamos con prioridad baja
        client_id=1,      # Asegúrate de que el ID 1 existe o cámbialo
        sla_policy_id=policy.id if policy else None,
        first_response_due_at=hace_60_minutos,
        resolution_due_at=hace_60_minutos + timedelta(hours=1)
    )
    
    db.session.add(ticket_vencido)
    db.session.commit()
    
    print(f"✅ Ticket #{ticket_vencido.id} creado con prioridad BAJA y vencido hace 5 min.")
    print("⏳ Ahora espera a que el Scheduler corra (máximo 60 segundos)...")