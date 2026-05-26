from flask_socketio import SocketIO

# 🚀 LA SOLUCIÓN: Desactivamos el manejo de sesiones nativo desde 
# el constructor de la clase para evitar el choque con Flask 3.1+
socketio = SocketIO(manage_session=False)