import logging
from flask import request
from flask_socketio import emit, join_room, leave_room
from utils.socketio import socketio
from sockets.connection_handlers import active_connections

logger = logging.getLogger(__name__)

room_presence = {}

def sync_presence(ticket_id):
    room_name = f"ticket_{ticket_id}"
    presence_data = room_presence.get(room_name, {"viewers": {}, "typers": {}})
    
    emit('presence_sync', {
        'viewers': list(presence_data['viewers'].values()),
        'typers': list(presence_data['typers'].values())
    }, room=room_name)

@socketio.on('join_ticket_presence')
def handle_join_presence(data):
    sid = request.sid
    user_data = active_connections.get(sid)
    if not user_data: return

    ticket_id = data.get('ticket_id')
    if not ticket_id: return
    
    # 🛡️ HARDENING 3: Extraemos el nombre verificado desde el Backend, ignoramos el payload
    user_name = user_data['username']
    room_name = f"ticket_{ticket_id}"

    join_room(room_name)

    if room_name not in room_presence:
        room_presence[room_name] = {"viewers": {}, "typers": {}}
        
    room_presence[room_name]["viewers"][sid] = user_name
    sync_presence(ticket_id)

@socketio.on('leave_ticket_presence')
def handle_leave_presence(data):
    sid = request.sid
    ticket_id = data.get('ticket_id')
    if not ticket_id: return
    
    room_name = f"ticket_{ticket_id}"
    leave_room(room_name)
    
    if room_name in room_presence:
        room_presence[room_name]["viewers"].pop(sid, None)
        room_presence[room_name]["typers"].pop(sid, None)
        sync_presence(ticket_id)

@socketio.on('typing_start')
def handle_typing_start(data):
    sid = request.sid
    user_data = active_connections.get(sid)
    if not user_data: return

    ticket_id = data.get('ticket_id')
    if not ticket_id: return
    
    # 🛡️ HARDENING 3: Verificación estricta de identidad para "Typing"
    user_name = user_data['username']
    room_name = f"ticket_{ticket_id}"
    
    if room_name not in room_presence: return 
        
    room_presence[room_name]["typers"][sid] = user_name
    emit('typing_sync', {'typers': list(room_presence[room_name]["typers"].values())}, room=room_name)

@socketio.on('typing_stop')
def handle_typing_stop(data):
    sid = request.sid
    ticket_id = data.get('ticket_id')
    
    if not ticket_id: return
    room_name = f"ticket_{ticket_id}"
    
    if room_name in room_presence and sid in room_presence[room_name]["typers"]:
        room_presence[room_name]["typers"].pop(sid, None)
        emit('typing_sync', {'typers': list(room_presence[room_name]["typers"].values())}, room=room_name)