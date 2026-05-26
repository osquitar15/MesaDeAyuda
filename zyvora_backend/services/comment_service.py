from models.comment import Comment
from models.ticket import Ticket  
from models.sla_log import SlaEventType
from services.sla_audit_service import SlaAuditService
from utils.db import db
from schemas.comment_schema import comments_schema
from datetime import datetime, timezone
from utils.events.dispatcher import EventDispatcher
from utils.events.event_types import EventType

class CommentService:
    @staticmethod
    def add_comment(ticket_id, user_id, text):
        if not text or not text.strip():
            return {"error": "El comentario no puede estar vacío"}, 400

        nuevo_comentario = Comment(text=text, ticket_id=ticket_id, user_id=user_id)
        db.session.add(nuevo_comentario)

        # --- 🚀 LÓGICA SLA: PRIMERA RESPUESTA DESACOPLADA ---
        ticket = Ticket.query.get(ticket_id)
        
        if ticket and ticket.first_response_due_at and not ticket.first_response_at:
            if ticket.client_id != user_id: # Confirmamos que responde un técnico/admin
                now = datetime.now(timezone.utc)
                due_at = ticket.first_response_due_at
                
                if due_at.tzinfo is None:
                    due_at = due_at.replace(tzinfo=timezone.utc)
                
                ticket.first_response_at = now
                
                # 🚀 DELEGAMOS LA AUDITORÍA AL SERVICIO
                metadata = {"target_at": due_at.isoformat()}
                if now <= due_at:
                    SlaAuditService.log_event(ticket, SlaEventType.FIRST_RESPONSE_MET, user_id, metadata)
                else:
                    SlaAuditService.log_event(ticket, SlaEventType.FIRST_RESPONSE_BREACHED, user_id, metadata)
        # ----------------------------------------

        db.session.commit()
        
        # 🚀 EVENT-DRIVEN: Emitimos el evento del comentario
        EventDispatcher.emit(
            EventType.NEW_COMMENT.value, 
            ticket=ticket, 
            actor_id=user_id, 
            comment_text=text
        )
        
        return {"message": "Comentario agregado exitosamente"}, 201

    @staticmethod
    def get_comments(ticket_id):
        comentarios = Comment.query.filter_by(ticket_id=ticket_id).order_by(Comment.created_at.asc()).all()
        resultado = comments_schema.dump(comentarios)
        return {"comments": resultado}, 200