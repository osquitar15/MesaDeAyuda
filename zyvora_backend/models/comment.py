from utils.db import db
from datetime import datetime, timezone

class Comment(db.Model):
    __tablename__ = 'comments'

    id = db.Column(db.Integer, primary_key=True)
    text = db.Column(db.Text, nullable=False)
    
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    ticket_id = db.Column(db.Integer, db.ForeignKey('tickets.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

    # Le enseñamos al modelo quién es su autor para que Marshmallow lo use
    author = db.relationship('User', backref=db.backref('comments', lazy=True))

    def to_dict(self):
        # Helper interno para forzar la zona horaria UTC y agregar la "Z"
        dt = self.created_at
        if dt:
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            formatted_date = dt.isoformat().replace('+00:00', 'Z')
        else:
            formatted_date = None

        return {
            "id": self.id,
            "text": self.text,
            "created_at": formatted_date,
            "user_id": self.user_id,
            "ticket_id": self.ticket_id
        }