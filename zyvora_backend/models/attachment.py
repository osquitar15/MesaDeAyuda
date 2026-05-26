from utils.db import db
from datetime import datetime, timezone

class Attachment(db.Model):
    __tablename__ = 'attachments'

    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(255), nullable=False) # Nombre original (ej: captura.png)
    file_path = db.Column(db.String(255), nullable=False) # Nombre seguro guardado en disco
    mimetype = db.Column(db.String(100), nullable=False) # Tipo MIME (ej: image/png)
    
    # Relaciones: Un adjunto puede ir suelto en el ticket o atado a un comentario
    ticket_id = db.Column(db.Integer, db.ForeignKey('tickets.id'), nullable=True)
    comment_id = db.Column(db.Integer, db.ForeignKey('comments.id'), nullable=True)
    
    # Quién subió el archivo
    uploaded_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    
    # 🚀 Actualizado a timezone.utc para evitar desfases horarios
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    # 🚀 RELACIONES EXPLÍCITAS (Enterprise Standard)
    # Conectamos con back_populates hacia la propiedad 'attachments' del modelo Ticket
    ticket = db.relationship('Ticket', back_populates='attachments')
    
    # Estos los mantenemos con backref por ahora hasta auditar esos modelos específicos
    comment = db.relationship('Comment', backref=db.backref('attachments', lazy=True))
    uploader = db.relationship('User', backref=db.backref('uploaded_files', lazy=True))

    def serialize(self):
        dt = self.created_at
        if dt and dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)

        return {
            'id': self.id,
            'filename': self.filename,
            'url': f"/uploads/{self.file_path}", # 🚀 URL que usará React
            'mimetype': self.mimetype,
            'ticket_id': self.ticket_id,
            'comment_id': self.comment_id,
            'uploaded_by': self.uploaded_by,
            'created_at': dt.isoformat().replace('+00:00', 'Z') if dt else None
        }