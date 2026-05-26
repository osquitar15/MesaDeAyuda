from utils.db import db

class TicketMetric(db.Model):
    __tablename__ = 'ticket_metrics'
    
    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey('tickets.id', ondelete='CASCADE'), nullable=False, unique=True)
    
    # Tiempos acumulados en minutos para cálculos rapidísimos de MTTR
    time_to_first_response_mins = db.Column(db.Integer, nullable=True)
    time_to_resolution_mins = db.Column(db.Integer, nullable=True)
    total_pause_time_mins = db.Column(db.Integer, default=0)
    
    # Banderas pre-calculadas (Evita cálculos en tiempo de ejecución en el dashboard)
    first_response_breached = db.Column(db.Boolean, default=False)
    resolution_breached = db.Column(db.Boolean, default=False)