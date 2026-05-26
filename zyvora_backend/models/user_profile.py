from utils.db import db
from datetime import datetime

class UserProfile(db.Model):
    __tablename__ = 'user_profiles'

    id = db.Column(db.Integer, primary_key=True)
    # Relación estricta 1:1, si se borra el user, se borra el perfil
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False)
    
    # Datos de Perfil Público/Interno
    full_name = db.Column(db.String(100), nullable=True)
    job_title = db.Column(db.String(100), nullable=True)
    avatar_url = db.Column(db.String(255), nullable=True)  # URL de S3 / Bucket / Local
    bio = db.Column(db.Text, nullable=True)
    timezone = db.Column(db.String(50), default='UTC', nullable=False)
    
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            "full_name": self.full_name,
            "job_title": self.job_title,
            "avatar_url": self.avatar_url,
            "bio": self.bio,
            "timezone": self.timezone
        }