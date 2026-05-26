from utils.db import db

class SlaPolicy(db.Model):
    __tablename__ = 'sla_policies'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False) 
    priority = db.Column(db.String(20), unique=True, nullable=False) 
    
    first_response_time_minutes = db.Column(db.Integer, nullable=False)
    resolution_time_minutes = db.Column(db.Integer, nullable=False)

    is_active = db.Column(db.Boolean, default=True)

    def serialize(self):
        return {
            "id": self.id,
            "name": self.name,
            "priority": self.priority,
            "first_response_time_minutes": self.first_response_time_minutes,
            "resolution_time_minutes": self.resolution_time_minutes,
            "is_active": self.is_active
        }