from utils.db import db
from datetime import datetime

class UserPreference(db.Model):
    __tablename__ = 'user_preferences'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False)
    
    # Enterprise Notification Settings (JSON para evitar migraciones por cada nuevo toggle)
    email_notifications = db.Column(db.JSON, default=lambda: {"tickets": True, "sla": True, "mentions": True, "marketing": False})
    realtime_notifications = db.Column(db.JSON, default=lambda: {"tickets": True, "sla": True, "mentions": True})
    
    # UI/UX Preferences
    theme = db.Column(db.String(20), default='system') # light, dark, system
    
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            "email_notifications": self.email_notifications,
            "realtime_notifications": self.realtime_notifications,
            "theme": self.theme
        }