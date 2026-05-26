from utils.db import db
from datetime import datetime

class TicketHistory(db.Model):
    __tablename__ = 'ticket_history'

    id = db.Column(db.Integer, primary_key=True)
    ticket_id = db.Column(db.Integer, db.ForeignKey('tickets.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False) # Quién hizo el cambio
    
    # Qué tipo de acción fue: "cambio_estado", "cambio_asignacion", "creacion"
    action = db.Column(db.String(50), nullable=False)
    
    # Para saber qué cambió exactamente
    old_value = db.Column(db.String(255), nullable=True)
    new_value = db.Column(db.String(255), nullable=True)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Relaciones inversas
    ticket = db.relationship('Ticket', backref=db.backref('history', lazy=True, order_by='TicketHistory.created_at.desc()'))
    user = db.relationship('User', backref=db.backref('history_actions', lazy=True))

    def serialize(self):
        return {
            'id': self.id,
            'ticket_id': self.ticket_id,
            'user_id': self.user_id,
            'user_name': self.user.username if self.user else 'Sistema',
            'action': self.action,
            'old_value': self.old_value,
            'new_value': self.new_value,
            'created_at': self.created_at.isoformat()
        }