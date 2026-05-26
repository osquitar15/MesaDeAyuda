import time
import uuid
import logging
from flask import request, g
from flask_socketio import join_room, leave_room, disconnect
from flask_jwt_extended import decode_token
from jwt.exceptions import ExpiredSignatureError, InvalidTokenError
from utils.socketio import socketio
from models.user import User
from models.ticket import Ticket
from utils.db import db

# 🛠️ FIX: Usar el motor de logs estructurado
zyvora_logger = logging.getLogger('zyvora')

active_connections = {}

@socketio.on('connect')
def handle_connect(auth):
    # Generar Trace ID para esta conexión de WebSocket
    ws_trace_id = f"ws-{uuid.uuid4().hex[:8]}"
    g.request_id = ws_trace_id

    encoded_token = request.cookies.get('access_token_cookie')
    client_ip = request.remote_addr

    if not encoded_token:
        zyvora_logger.warning("WS Connection Rejected: No session cookie", extra={"ip": client_ip})
        return False 

    csrf_token = auth.get('csrf_token') if auth and isinstance(auth, dict) else None

    if not csrf_token:
        zyvora_logger.warning("WS Connection Rejected: Missing CSRF Token (CSWSH Prevention)", extra={"ip": client_ip})
        return False

    try:
        decoded_token = decode_token(encoded_token)
        expected_csrf = decoded_token.get('csrf')
        
        if not expected_csrf or csrf_token != expected_csrf:
            zyvora_logger.warning("WS Intrusion Detected: CSRF Forgery", extra={"ip": client_ip})
            return False

        user_id = str(decoded_token['sub']) 
        token_version = decoded_token.get('tv') 
        sid = request.sid
        
        # 🛠️ FIX: Sintaxis SQLAlchemy 2.0 (Enterprise Standard)
        user = db.session.get(User, user_id)
        if not user or not getattr(user, 'is_active', True) or user.token_version != token_version:
            zyvora_logger.warning("WS Connection Rejected: Ghost/Revoked Session", extra={"user_id": user_id, "ip": client_ip})
            return False

        # Registrar conexión con telemetría de tiempo
        active_connections[sid] = {
            'user_id': user_id,
            'role': user.role,
            'username': user.username,
            'connected_at': time.time(),
            'trace_id': ws_trace_id
        }
        
        room_name = f"user_{user_id}"
        join_room(room_name)
        
        zyvora_logger.info("WS Connected", extra={
            "sid": sid,
            "user_id": user_id,
            "role": user.role,
            "username": user.username
        })
        
    except (ExpiredSignatureError, InvalidTokenError):
        zyvora_logger.warning("WS Connection Rejected: Invalid/Expired Token", extra={"ip": client_ip})
        return False 
    except Exception as e:
        zyvora_logger.error("Critical Error in WS Connect", extra={"error_detail": str(e)}, exc_info=True)
        return False


@socketio.on('disconnect')
def handle_disconnect():
    sid = request.sid
    user_data = active_connections.pop(sid, None) 
    
    if user_data:
        g.request_id = user_data.get('trace_id', 'unknown')
        session_duration_sec = round(time.time() - user_data.get('connected_at', time.time()), 2)
        
        zyvora_logger.info("WS Disconnected", extra={
            "sid": sid,
            "user_id": user_data['user_id'],
            "username": user_data['username'],
            "session_duration_sec": session_duration_sec
        })
    else:
        g.request_id = f"ws-{uuid.uuid4().hex[:8]}"
        zyvora_logger.warning("WS Disconnected: Stateless socket dropped", extra={"sid": sid})


@socketio.on('join_ticket')
def handle_join_ticket(data):
    sid = request.sid
    user_data = active_connections.get(sid)
    
    if not user_data:
        zyvora_logger.error("WS Invalid Action: join_ticket without valid session", extra={"sid": sid})
        disconnect() 
        return

    g.request_id = user_data.get('trace_id', 'unknown')
    ticket_id = data.get('ticket_id')
    user_id = user_data['user_id']
    role = user_data['role']
    
    if ticket_id:
        # 🛠️ FIX: Sintaxis SQLAlchemy 2.0
        ticket = db.session.get(Ticket, ticket_id)
        
        if not ticket:
            return 
            
        if role == 'client' and str(ticket.client_id) != str(user_id):
            zyvora_logger.warning("WS Intrusion Detected: IDOR Attempt on ticket room", extra={
                "user_id": user_id, 
                "target_ticket_id": ticket_id
            })
            disconnect() 
            return

        room_name = f"ticket_{ticket_id}"
        join_room(room_name)
        zyvora_logger.info("WS Room Joined", extra={"room": room_name, "username": user_data['username']})


@socketio.on('leave_ticket')
def handle_leave_ticket(data):
    sid = request.sid
    user_data = active_connections.get(sid)
    
    if not user_data:
        return 

    g.request_id = user_data.get('trace_id', 'unknown')
    ticket_id = data.get('ticket_id')
    if ticket_id:
        room_name = f"ticket_{ticket_id}"
        leave_room(room_name)
        zyvora_logger.info("WS Room Left", extra={"room": room_name, "username": user_data['username']})