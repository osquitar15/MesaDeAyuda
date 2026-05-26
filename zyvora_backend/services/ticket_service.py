from models.ticket import Ticket
from models.sla_policy import SlaPolicy 
from utils.db import db
from datetime import datetime, timezone, timedelta 
from models.sla_log import SlaEventType 
from services.sla_audit_service import SlaAuditService
from models.ticket_history import TicketHistory
from services.notification_service import NotificationService
from utils.events.dispatcher import EventDispatcher
from utils.events.event_types import EventType

class TicketService:
    @staticmethod
    def create_ticket(data, client_id):
        title = data.get('title')
        description = data.get('description')
        
        # 🛡️ FRONTERA DE SEGURIDAD: Solo leemos la severidad del cliente
        client_severity = data.get('client_severity') or data.get('priority', 'media')
        client_severity = client_severity.lower()

        if not title or not description:
            return {"error": "El título y la descripción son obligatorios"}, 400

        # 🚀 MATRIZ DE TRIAGE INICIAL (Enterprise Mapping)
        severity_mapping = {
            'baja': 'baja',
            'media': 'media',
            'alta': 'media',      # Requiere triage técnico para subir a alta real
            'urgente': 'alta'     # Reserva SLA 'urgente' para confirmación IT
        }
        
        system_priority = severity_mapping.get(client_severity, 'media')

        # --- 🚀 LÓGICA SLA: CÁLCULO PREDICTIVO SEGURO (FIXED TIMEZONE) ---
        policy = SlaPolicy.query.filter_by(priority=system_priority, is_active=True).first()
        first_response_due = None
        resolution_due = None
        policy_id = None

        # 🛠️ FIX: Capturamos el "ahora" exacto en UTC
        # Y forzamos que Python no asuma zonas horarias locales
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)

        if policy:
            first_response_due = now_utc + timedelta(minutes=policy.first_response_time_minutes)
            resolution_due = now_utc + timedelta(minutes=policy.resolution_time_minutes)
            policy_id = policy.id
        # -----------------------------------------------

        # 3. Creamos el ticket usando la arquitectura desacoplada
        nuevo_ticket = Ticket(
            title=title,
            description=description,
            client_severity=client_severity,      
            system_priority=system_priority,      
            client_id=client_id,
            sla_policy_id=policy_id,                
            created_at=now_utc,                   # 🛠️ FIX: Forzamos la creación en UTC
            first_response_due_at=first_response_due, 
            resolution_due_at=resolution_due          
        )

        # 4. Guardamos en la base de datos
        db.session.add(nuevo_ticket)
        db.session.commit()
        EventDispatcher.emit(EventType.TICKET_CREATED.value, ticket=nuevo_ticket)
        return {"message": "Ticket creado exitosamente", "ticket": nuevo_ticket.serialize()}, 201
    
    @staticmethod
    def get_tickets(user_id, role):
        if role == 'admin':
            tickets = Ticket.query.order_by(Ticket.created_at.desc()).all()
        elif role == 'tech':
            tickets = Ticket.query.filter((Ticket.tech_id == user_id) | (Ticket.tech_id == None)).order_by(Ticket.created_at.desc()).all()
        else:
            tickets = Ticket.query.filter_by(client_id=user_id).order_by(Ticket.created_at.desc()).all()
            
        return {"tickets": [t.serialize() for t in tickets]}, 200
    
    @staticmethod
    def get_ticket_by_id(ticket_id, user_id, role):
        ticket = Ticket.query.get(ticket_id)
        
        if not ticket:
            return {"error": "Ticket no encontrado"}, 404
            
        if role == 'client' and ticket.client_id != user_id:
            return {"error": "No tienes permiso para ver este ticket"}, 403
            
        return {"ticket": ticket.serialize()}, 200

    @staticmethod
    def update_status(ticket_id, new_status, user_id, role):
        # 1. Validaciones de seguridad y existencia
        if role not in ['tech', 'admin']:
            return {"error": "Solo el personal autorizado puede actualizar el estado"}, 403
            
        ticket = Ticket.query.get(ticket_id)
        if not ticket:
            return {"error": "Ticket no encontrado"}, 404
            
        if new_status not in ['abierto', 'en_progreso', 'resuelto']:
            return {"error": "Estado no válido"}, 400
            
        # 2. Auto-asignación si entra en progreso
        if new_status == 'en_progreso' and ticket.tech_id is None:
            ticket.tech_id = user_id
            
        # --- 🚀 3. LÓGICA SLA: RESOLUCIÓN DESACOPLADA ---
        if new_status == 'resuelto' and ticket.status != 'resuelto':
            if ticket.resolution_due_at and not ticket.resolved_at:
                now = datetime.now(timezone.utc)
                
                # 🛠️ NORMALIZACIÓN: Forzamos la fecha de la BD a ser UTC
                due_at = ticket.resolution_due_at
                if due_at.tzinfo is None:
                    due_at = due_at.replace(tzinfo=timezone.utc)
                
                ticket.resolved_at = now
                
                # 🚀 DELEGAMOS LA AUDITORÍA AL SERVICIO CENTRALIZADO
                metadata = {"target_at": due_at.isoformat()}
                if now <= due_at:
                    SlaAuditService.log_event(ticket, SlaEventType.RESOLUTION_MET, user_id, metadata)
                else:
                    SlaAuditService.log_event(ticket, SlaEventType.RESOLUTION_BREACHED, user_id, metadata)
        # ---------------------------------
            
        # 4. Guardar cambios en la base de datos
        old_status = ticket.status
        ticket.status = new_status
        db.session.commit()

        # 🚀 EVENT-DRIVEN: Reemplazamos la llamada directa a NotificationService
        EventDispatcher.emit(
            EventType.TICKET_STATUS_CHANGED.value, 
            ticket=ticket, 
            actor_id=user_id, 
            old_status=old_status, 
            new_status=new_status
        )
        
        return {"message": "Estado actualizado exitosamente", "ticket": ticket.serialize()}, 200
    
    @staticmethod
    def update_priority(ticket_id, new_priority, user_id, role, justification):
        # 1. Seguridad de capa
        if role not in ['tech', 'admin']:
            return {"error": "Solo el personal de soporte puede cambiar la prioridad técnica"}, 403

        ticket = Ticket.query.get(ticket_id)
        if not ticket:
            return {"error": "Ticket no encontrado"}, 404

        old_priority = ticket.system_priority
        if old_priority == new_priority:
            return {"error": f"El ticket ya tiene la prioridad técnica '{new_priority}'"}, 400

        # 2. Validar que la nueva política exista
        new_policy = SlaPolicy.query.filter_by(priority=new_priority, is_active=True).first()
        if not new_policy:
            return {"error": f"No existe una política SLA activa para la prioridad: {new_priority}"}, 400

        # 3. 🚀 RECÁLCULO BASE CERO (Enterprise Standard)
        # Se calcula desde la creación del ticket para mantener la integridad del tiempo transcurrido
        if ticket.created_at.tzinfo is None:
            ticket_created_at = ticket.created_at.replace(tzinfo=timezone.utc)
        else:
            ticket_created_at = ticket.created_at

        old_policy_id = ticket.sla_policy_id
        ticket.sla_policy_id = new_policy.id
        
        # Nuevos targets
        ticket.first_response_due_at = ticket_created_at + timedelta(minutes=new_policy.first_response_time_minutes)
        ticket.resolution_due_at = ticket_created_at + timedelta(minutes=new_policy.resolution_time_minutes)
        
        # 4. Actualizar estado y métricas de recálculo
        now = datetime.now(timezone.utc)
        ticket.system_priority = new_priority
        ticket.sla_recalculated_at = now
        ticket.sla_recalculation_count += 1

        # 5. 🛡️ AUDITORÍA ESTRICTA
        # Historial visual para el cliente/agente
        history_entry = TicketHistory(
            ticket_id=ticket.id,
            user_id=user_id,
            action='cambio_prioridad',
            old_value=old_priority,
            new_value=new_priority
        )
        db.session.add(history_entry)

        # Log inmutable para el motor SLA
        metadata = {
            "justification": justification,
            "old_priority": old_priority,
            "new_priority": new_priority,
            "new_first_response_due_at": ticket.first_response_due_at.isoformat(),
            "new_resolution_due_at": ticket.resolution_due_at.isoformat()
        }
        # Invocamos al servicio de auditoría que ya tienes implementado
        SlaAuditService.log_event(ticket, SlaEventType.SLA_RECALCULATED, user_id, metadata)

        db.session.commit()
        
        # 🚀 EVENT-DRIVEN: Reemplazamos la llamada directa
        EventDispatcher.emit(
            EventType.TICKET_PRIORITY_CHANGED.value,
            ticket=ticket,
            actor_id=user_id,
            old_priority=old_priority,
            new_priority=new_priority
        )

        return {"message": "Prioridad técnica y SLA recalculados exitosamente", "ticket": ticket.serialize()}, 200

    @staticmethod
    def assign_ticket(ticket_id, tech_id, admin_id, role):
        # 1. Seguridad: Solo admins pueden asignar tickets arbitrariamente
        if role != 'admin':
            return {"error": "Solo los administradores pueden asignar tickets"}, 403

        ticket = Ticket.query.get(ticket_id)
        if not ticket:
            return {"error": "Ticket no encontrado"}, 404

        old_tech_id = ticket.tech_id
        if old_tech_id == tech_id:
            return {"error": "El ticket ya está asignado a este técnico"}, 400

        # 2. Actualizamos la asignación
        ticket.tech_id = tech_id
        db.session.commit()

        # 🚀 EVENT-DRIVEN: Emitimos el evento de asignación
        EventDispatcher.emit(
            EventType.TICKET_ASSIGNED.value,
            ticket=ticket,
            actor_id=admin_id,
            tech_id=tech_id,
            old_tech_id=old_tech_id
        )

        return {"message": "Ticket asignado exitosamente", "ticket": ticket.serialize()}, 200