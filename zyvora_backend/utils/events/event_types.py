from enum import Enum

class EventType(Enum):
    # Eventos de Ticket
    TICKET_CREATED = "TICKET_CREATED"
    TICKET_STATUS_CHANGED = "TICKET_STATUS_CHANGED"
    TICKET_PRIORITY_CHANGED = "TICKET_PRIORITY_CHANGED"
    TICKET_ASSIGNED = "TICKET_ASSIGNED"
    
    # Eventos de Comentarios
    NEW_COMMENT = "NEW_COMMENT"
    
    # Eventos SLA (Para futura migración, por ahora los dejamos declarados)
    SLA_WARNING = "SLA_WARNING"
    SLA_BREACHED = "SLA_BREACHED"