from app import create_app
from utils.db import db
from models.ticket import Ticket
from datetime import datetime, timezone

app = create_app()

with app.app_context():
    # Cambiar este numero por el ID del ticket que se va a cambiar la fecha
    TICKET_ID = 1
    
    ticket = Ticket.query.get(TICKET_ID)
    
    if ticket:
        # Le ponemos una fecha del pasado (Año Nuevo de 2024)
        ticket.first_response_due_at = datetime(2026, 5, 11, 10, 0, 0, tzinfo=timezone.utc)
        db.session.commit()
        print(f"✅ ¡Viaje en el tiempo exitoso! El ticket #{ticket.id} ahora venció el {ticket.first_response_due_at}")
    else:
        print(f"❌ No se encontró el ticket con ID {TICKET_ID}")