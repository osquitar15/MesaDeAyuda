from flask import request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from services.ticket_service import TicketService
from models.user import User
from services.comment_service import CommentService
import os
import uuid
import magic
from werkzeug.utils import secure_filename
from utils.db import db
from models.ticket import Ticket
from models.attachment import Attachment
from models.ticket_history import TicketHistory
from datetime import datetime, timezone
from services.realtime_service import RealtimeService
from services.sla_service import SLAService
from utils.sanitizer import sanitize_html

# 1. Función para CREAR un ticket
@jwt_required()
@jwt_required()
def create_ticket():
    data = request.get_json()
    
    # 🛡️ HARDENING: Sanitización de Inputs contra XSS
    if 'title' in data:
        data['title'] = sanitize_html(data['title'])
    if 'description' in data:
        data['description'] = sanitize_html(data['description'])
    
    # Extraemos el ID del usuario directamente de su Token de seguridad
    client_id = int(get_jwt_identity())
    
    response, status_code = TicketService.create_ticket(data, client_id)
    return jsonify(response), status_code

# 2. Función para OBTENER los tickets (La nueva)
@jwt_required()
def get_tickets():
    # Extraemos el ID
    current_user_id = int(get_jwt_identity())
    
    # Buscamos al usuario en la base de datos para saber su ROL
    user = User.query.get(current_user_id)
    
    if not user:
        return jsonify({"error": "Usuario no encontrado"}), 404

    # Le pasamos el ID y el Rol al servicio para que traiga los tickets correctos
    response, status_code = TicketService.get_tickets(user.id, user.role)
    return jsonify(response), status_code

@jwt_required()
def get_ticket(ticket_id):
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)
    
    response, status_code = TicketService.get_ticket_by_id(ticket_id, user.id, user.role)
    return jsonify(response), status_code

@jwt_required()
def update_ticket_status(ticket_id):
    current_user_id = get_jwt_identity()

    ticket = Ticket.query.get(ticket_id)
    if not ticket:
        return jsonify({"error": "Ticket no encontrado"}), 404

    data = request.get_json()
    new_status = data.get('status')

    if not new_status:
         return jsonify({"error": "El nuevo estado es requerido"}), 400

    valid_statuses = [
        'abierto', 'asignado', 'en_progreso', 'en_espera_cliente',
        'en_espera_tercero', 'escalado', 'resuelto', 'cerrado', 'reabierto'
    ]

    if new_status not in valid_statuses:
        return jsonify({"error": f"Estado inválido. Use: {', '.join(valid_statuses)}"}), 400

    if ticket.status == new_status:
        return jsonify({"message": "El ticket ya tiene ese estado", "ticket": ticket.serialize()}), 200

    old_status = ticket.status
    ticket.status = new_status

    # ⏱️ LÓGICA SLA ORIGINAL: RESOLUCIÓN
    if new_status in ['resuelto', 'cerrado'] and ticket.resolved_at is None:
        ticket.resolved_at = datetime.now(timezone.utc)
        # 🛑 INYECCIÓN ENTERPRISE: Congelar métrica de resolución
        SLAService.record_resolution(ticket) 
    elif new_status == 'reabierto':
        ticket.resolved_at = None

    # 🛑 NUEVA LÓGICA SLA ENTERPRISE: PAUSA Y REANUDACIÓN (CLOCK CONTROL)
    paused_statuses = ['en_espera_cliente', 'en_espera_tercero']
    
    # 1. ¿El ticket ENTRA en pausa?
    if new_status in paused_statuses and old_status not in paused_statuses:
        SLAService.pause_sla(ticket, actor_id=current_user_id)
        
    # 2. ¿El ticket SALE de pausa? (Se reanuda)
    elif old_status in paused_statuses and new_status not in paused_statuses:
        SLAService.resume_sla(ticket, actor_id=current_user_id)

    # ⏱️ NUEVA LÓGICA SLA: RESOLUCIÓN
    if new_status in ['resuelto', 'cerrado'] and ticket.resolved_at is None:
        ticket.resolved_at = datetime.now(timezone.utc)
    elif new_status == 'reabierto':
        # Si lo reabren, limpiamos la fecha de resolución para que siga contando
        ticket.resolved_at = None

    history_entry = TicketHistory(
        ticket_id=ticket.id,
        user_id=current_user_id,
        action='cambio_estado',
        old_value=old_status,
        new_value=new_status
    )

    db.session.add(history_entry)
    db.session.commit()

    # 🛑 INYECCIÓN DE DEBUGGING
    print(f"🛑 DEBUG: Entrando a lógica Realtime...")
    print(f"🛑 DEBUG: Ticket Client ID es -> {ticket.client_id}")
    print(f"🛑 DEBUG: Current User ID (quien hace el cambio) es -> {current_user_id}")

    # 🚀 REALTIME: Notificar al cliente
    if ticket.client_id:
        print("🛑 DEBUG: Pasó el IF del cliente. Llamando a RealtimeService...")
        RealtimeService.emit_user_notification(ticket.client_id, {
            "title": "Actualización de Ticket",
            "message": f"Tu ticket #{ticket.id} ha cambiado a estado: {new_status}",
            "ticket_id": ticket.id
        })
        
    if ticket.tech_id and str(ticket.tech_id) != str(current_user_id):
        print("🛑 DEBUG: Pasó el IF del técnico. Llamando a RealtimeService...")
        RealtimeService.emit_user_notification(ticket.tech_id, {
            "title": "Cambio de Estado",
            "message": f"El ticket #{ticket.id} que tienes asignado pasó a: {new_status}",
            "ticket_id": ticket.id
        })

    return jsonify({
        "message": "Estado actualizado correctamente",
        "ticket": ticket.serialize()
    }), 200

# NUEVA FUNCIÓN PARA OBTENER EL HISTORIAL DE LOS TICKETS
@jwt_required()
def get_ticket_history(ticket_id):
    ticket = Ticket.query.get(ticket_id)
    if not ticket:
        return jsonify({"error": "Ticket no encontrado"}), 404
        
    history = TicketHistory.query.filter_by(ticket_id=ticket_id).order_by(TicketHistory.created_at.desc()).all()
    
    return jsonify({
        "history": [h.serialize() for h in history]
    }), 200


@jwt_required()
def add_comment(ticket_id):
    current_user_id = int(get_jwt_identity())
    data = request.get_json()
    
    # 🛡️ HARDENING: Sanitización estricta del comentario contra inyecciones XSS
    text = data.get('text')
    if text:
        text = sanitize_html(text)
    
    response, status_code = CommentService.add_comment(ticket_id, current_user_id, text)

    if status_code == 201:
        # 🛠️ RESTAURAMOS LA LÓGICA DE SLA Y AUTOASIGNACIÓN
        user = User.query.get(current_user_id)
        ticket = Ticket.query.get(ticket_id)

        # 🛑 SENSORES DE DEBUGGING
        print(f"🛑 DEBUG CONTROLLER: Evaluando comentario en Ticket #{ticket.id}")
        print(f"🛑 DEBUG CONTROLLER: Rol del usuario que comenta: '{user.role}'")
        print(f"🛑 DEBUG CONTROLLER: Estado de first_response_at: {ticket.first_response_at}")

        # 🛡️ REGLA DE NEGOCIO: SLA y Asignación SOLO para personal de soporte
        if user.role in ['tech', 'admin']:
            # Lógica SLA: Primera Respuesta
            if ticket.first_response_at is None:
                print("🛑 DEBUG CONTROLLER: ¡Pasó las validaciones! Guardando primera respuesta y calculando SLA...")
                ticket.first_response_at = datetime.now(timezone.utc)
                
                # INYECCIÓN ENTERPRISE
                from services.sla_service import SLAService
                SLAService.record_first_response(ticket)
            else:
                print("🛑 DEBUG CONTROLLER: Ignorado. El ticket YA TENÍA primera respuesta antes.")

            # 🛠️ FIX: Auto-asignación protegida por RBAC
            if ticket.tech_id is None:
                ticket.tech_id = user.id
                history_assign = TicketHistory(
                    ticket_id=ticket.id, user_id=user.id, action='cambio_asignacion',
                    old_value='Sin asignar', new_value=user.username
                )
                db.session.add(history_assign)

                old_status = ticket.status
                if old_status not in ['asignado', 'en_progreso']:
                    ticket.status = 'asignado'
                    history_status = TicketHistory(
                        ticket_id=ticket.id, user_id=user.id, action='cambio_estado',
                        old_value=old_status, new_value='asignado'
                    )
                    db.session.add(history_status)
        else:
            print("🛑 DEBUG CONTROLLER: Ignorado. El usuario es un CLIENTE, no cuenta para SLA ni auto-asignación.")

        db.session.commit() # Guardamos los cambios de SLA y asignación

        # 🚀 REALTIME: Usamos el canal seguro (emit_ticket_comment)
        try:
            from services.realtime_service import RealtimeService
            # Mandamos una señal de "zumbido" para que el frontend despierte y haga el fetch
            RealtimeService.emit_ticket_comment(ticket_id, {"action": "refresh_comments"})
            print(f"✅ WS: Señal de refresco enviada a la sala ticket_{ticket_id}")
        except Exception as e:
            print(f"🔥 ERROR CRÍTICO WS: {str(e)}")

        # Hacemos que sea a prueba de fallos: buscamos 'comment', o 'data', o mandamos toda la respuesta
        comentario_data = response.get('comment') or response.get('data') or response
        
        try:
            print(f"🛑 DEBUG WS: Intentando emitir a sala ticket_{ticket_id}...")
            from services.realtime_service import RealtimeService
            RealtimeService.emit_ticket_comment(ticket_id, comentario_data)
            print(f"🛑 DEBUG WS: Emisión exitosa a la sala.")
        except Exception as e:
            print(f"🔥 ERROR CRÍTICO WS AL EMITIR COMENTARIO: {str(e)}")

    return jsonify(response), status_code

@jwt_required()
def get_comments(ticket_id):
    response, status_code = CommentService.get_comments(ticket_id)
    return jsonify(response), status_code

@jwt_required()
def upload_ticket_attachment(ticket_id):
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)
    
    # 1. Verificar que el ticket existe
    ticket = Ticket.query.get(ticket_id)
    if not ticket:
        return jsonify({"error": "Ticket no encontrado"}), 404

    # 🛡️ SEGURIDAD 1: Prevención IDOR en Uploads
    if user.role == 'client' and ticket.client_id != user.id:
        return jsonify({"error": "No tienes permiso para subir archivos a un ticket que no es tuyo"}), 403

    # 2. Verificar si viene un archivo en la petición
    if 'file' not in request.files:
        return jsonify({"error": "No se envió ningún archivo"}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "Nombre de archivo vacío"}), 400

    if file:
        # 🛡️ SEGURIDAD 2: Validación Profesional (Mapeo Estricto Extensión -> Magic Bytes)
        # Diccionario que obliga a que la extensión coincida EXACTAMENTE con su Mime-Type real
        ALLOWED_FILE_TYPES = {
            'png': ['image/png'],
            'jpg': ['image/jpeg'],
            'jpeg': ['image/jpeg'],
            'pdf': ['application/pdf'],
            'doc': ['application/msword'],
            'docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
            'txt': ['text/plain'],
            'csv': ['text/csv', 'application/csv']
        }
        
        # 1. Extraer y validar extensión
        ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else ''
        
        if ext not in ALLOWED_FILE_TYPES:
            return jsonify({"error": "Extensión de archivo no permitida. Seguridad estricta."}), 400

        # 2. Leer Magic Bytes reales del contenido
        file_bytes = file.read(2048)
        file.seek(0) # Retornar el puntero para que Flask pueda guardar el archivo después
        real_mime_type = magic.from_buffer(file_bytes, mime=True)
        
        # 3. Validación cruzada: ¿El contenido coincide con la extensión?
        if real_mime_type not in ALLOWED_FILE_TYPES[ext]:
            print(f"[SECURITY ALERT] Falsificación detectada: Archivo {file.filename} dice ser {ext} pero contiene {real_mime_type}")
            return jsonify({"error": "El contenido del archivo no coincide con su extensión. Intento de falsificación bloqueado."}), 400

        # 🛡️ SEGURIDAD 3: Límite de Tamaño (Doble Validación para evitar DoS en RAM)
        file.seek(0, os.SEEK_END)
        file_length = file.tell()
        MAX_FILE_SIZE = 5 * 1024 * 1024 # 5 MB

        if file_length > MAX_FILE_SIZE:
             return jsonify({"error": "El archivo excede el límite estricto de 5MB."}), 413
             
        file.seek(0, os.SEEK_SET)

        # 3. Asegurar el nombre del archivo
        original_filename = secure_filename(file.filename)
        unique_filename = f"{uuid.uuid4().hex}_{original_filename}"
        
        # 4. Guardar archivo físicamente
        file_path = os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename)
        file.save(file_path)

        # 5. Registrar en auditoría y base de datos
        new_attachment = Attachment(
            filename=original_filename,
            file_path=unique_filename,
            mimetype=file.mimetype,
            ticket_id=ticket_id,
            uploaded_by=current_user_id
        )
        
        # 🚀 Trazabilidad en el Historial del Ticket
        history_entry = TicketHistory(
            ticket_id=ticket.id,
            user_id=current_user_id,
            action='archivo_adjunto',
            old_value='Ninguno',
            new_value=original_filename
        )
        
        db.session.add(new_attachment)
        db.session.add(history_entry)
        db.session.commit()

        return jsonify({
            "message": "Archivo subido y asegurado exitosamente",
            "attachment": new_attachment.serialize()
        }), 201
    

@jwt_required()
def update_ticket_priority(ticket_id):
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)
        
    data = request.get_json()
    new_priority = data.get('system_priority')
    justification = data.get('justification', 'Reclasificación en Triage') # ITSM best practice

    if not new_priority:
        return jsonify({"error": "La nueva prioridad técnica (system_priority) es requerida"}), 400

    response, status_code = TicketService.update_priority(ticket_id, new_priority, user.id, user.role, justification)
    return jsonify(response), status_code