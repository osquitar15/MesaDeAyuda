from flask import Flask, jsonify, send_from_directory, request
import os 
from config import Config
from utils.db import db
from utils.socketio import socketio
from sockets import connection_handlers
import sockets.presence_events
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_mail import Mail
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from datetime import timedelta
from dotenv import load_dotenv
from models.notification import Notification
# Importación de Blueprints
from routes.auth_routes import auth_bp
from routes.ticket_routes import ticket_bp
from routes.user_routes import user_bp
from routes.admin_routes import admin_bp
from routes.notification_routes import notification_bp
from routes.analytics_routes import analytics_bp
# Modelos
from models.user import User
from models.ticket_metric import TicketMetric     # <-- AGREGAR ESTO
from models.sla_audit_log import SlaAuditLog      # <-- AGREGAR ESTO
from models.invitation import InvitationCode
from models.ticket import Ticket
from models.comment import Comment
from models.attachment import Attachment
from models.ticket_history import TicketHistory
from models.reset_token import PasswordResetToken
from models.sla_log import SlaLog
from models.user_session import UserSession
from models.audit_security_log import AuditSecurityLog
from models.user_profile import UserProfile
from models.user_preference import UserPreference
from flask_migrate import Migrate
from flask_apscheduler import APScheduler
from jobs.sla_scheduler import check_sla_breaches
from flask_jwt_extended import jwt_required, get_jwt_identity
from sockets import connection_handlers 
import sockets.presence_events
from routes.notification_routes import notification_bp
from werkzeug.middleware.proxy_fix import ProxyFix
from flask import g
import uuid
import time
from utils.logger import setup_enterprise_logger
from utils.errors import register_error_handlers
from utils.db_telemetry import setup_db_telemetry
from routes.health_routes import health_bp
from utils.events.listeners.notification_listener import register_notification_listeners


zyvora_logger = setup_enterprise_logger()
mail = Mail()
load_dotenv()

print(f"Usando Base de Datos: {os.getenv('DATABASE_URI')}")

# 🛡️ FIX: Desactivar Limiter en entorno serverless/FreeTier sin Redis
is_production = os.environ.get('RENDER') is not None
redis_uri = os.getenv('REDIS_URL', 'memory://')

# Solo habilitamos el limiter si estamos en local, o si tenemos un REDIS_URL real
limiter_enabled = not is_production or redis_uri != 'memory://'

limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["5000 per day", "500 per hour"], 
    storage_uri=redis_uri,
    enabled=limiter_enabled  # <-- Se desactiva inteligentemente en Render
)

import logging

# 🛠️ CONFIGURACIÓN DE LOGS ENTERPRISE
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

class PollingFilter(logging.Filter):
    def filter(self, record):
        log_message = record.getMessage()
        if '/api/notifications' in log_message or '/comments' in log_message:
            return False
        return True

log_werkzeug = logging.getLogger('werkzeug')
log_werkzeug.setLevel(logging.INFO)
log_werkzeug.addFilter(PollingFilter())

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    migrate = Migrate(app, db)

    app.config['UPLOAD_FOLDER'] = os.path.join(app.root_path, 'uploads')
    app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024 
    
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    allowed_origins = ["http://localhost:5173", "https://zyvora-frontend.vercel.app"]

    # 🛡️ CORS RESTRINGIDO ENTERPRISE (Cubre API y Uploads, elimina necesidad de hacks)
    CORS(app, resources={
        r"/api/*": {"origins": allowed_origins},
        r"/uploads/*": {"origins": allowed_origins}
    }, 
    supports_credentials=True, 
    allow_headers=["Content-Type", "Authorization", "X-CSRF-Token", "X-Request-ID"],
    expose_headers=["X-Request-ID"] # Permite que el frontend pueda leer esta cabecera en las respuestas
    )
    # 🛡️ PROXY FIX PARA RENDER
    # Le dice a Flask que confíe en 1 nivel de proxy (el Load Balancer de Render)
    # Esto asegura que get_remote_address lea la IP real del cliente y no la del LB.
    if os.environ.get('RENDER') is not None:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)
    
    # Inicializar herramientas
    register_notification_listeners()
    db.init_app(app)
    with app.app_context():
        setup_db_telemetry()
    jwt = JWTManager(app)
    mail.init_app(app)
    limiter.init_app(app)

    @jwt.user_lookup_loader
    def user_lookup_callback(_jwt_header, jwt_data):
        identity = jwt_data["sub"]
        token_version = jwt_data.get("tv")
        
        user = db.session.get(User, identity)
        
        # Si el usuario no existe, está inactivo, o la versión del token no coincide con la DB -> 401 Automático
        if user and user.is_active and token_version == user.token_version:
            return user
        return None

    # 🆕 INICIALIZAR SOCKET.IO (Asignamos la app y configuramos CORS para WS)
    is_production = os.environ.get('RENDER') is not None
    mode = 'gevent' if is_production else 'threading'

    socketio.init_app(
        app, 
        cors_allowed_origins=allowed_origins, 
        async_mode=mode, # <-- MAGIA DINÁMICA
        manage_session=False,
        logger=False, 
        engineio_logger=False
    )

    # 🆕 Importamos los handlers para que SocketIO los registre
    import sockets.connection_handlers

    # Reglas específicas de seguridad
    limiter.limit("30 per minute")(auth_bp)
    limiter.limit("30 per minute")(ticket_bp)

    # Registrar Blueprints
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(ticket_bp, url_prefix='/api/tickets')
    app.register_blueprint(user_bp, url_prefix='/api/users')
    app.register_blueprint(admin_bp, url_prefix='/api/admin')
    app.register_blueprint(analytics_bp, url_prefix='/api/analytics')
    app.register_blueprint(notification_bp, url_prefix='/api/notifications')
    app.register_blueprint(health_bp, url_prefix='/api/health')

    # 🛡️ OWASP SECURITY HEADERS MIDDLEWARE
    @app.after_request
    def process_response_and_log(response):
           # 🚨 FIX: Verificación más robusta para ignorar WebSockets
        if '/socket.io' in request.path:
            return response
        # 1. Cabeceras de Seguridad OWASP Reforzadas
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY' # Cambiado a DENY (API no debe ser embebida)
        response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains; preload'
        response.headers['Referrer-Policy'] = 'no-referrer'
        response.headers['Permissions-Policy'] = 'geolocation=(), camera=(), microphone=()'
        
        # 2. Content-Security-Policy (CSP)
        # Vital para /uploads. Evita que archivos subidos (como .html o .svg maliciosos)
        # ejecuten scripts en el contexto del dominio de la API.
        response.headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'; form-action 'none';"

        # Nota: El parche CORS manual fue eliminado. Flask-CORS ahora maneja todo correctamente.
        return response

    @app.route('/uploads/<path:filename>')
    @jwt_required()
    def serve_uploaded_file(filename):
        current_user_id = int(get_jwt_identity())
        user = User.query.get(current_user_id)

        attachment = Attachment.query.filter_by(file_path=filename).first()
        if not attachment:
            return jsonify({"error": "Archivo no encontrado o no existe"}), 404

        ticket = Ticket.query.get(attachment.ticket_id)
        if not ticket:
            return jsonify({"error": "El ticket asociado ya no existe"}), 404

        if user.role == 'client' and ticket.client_id != user.id:
            return jsonify({"error": "Acceso denegado. Este archivo pertenece a otro cliente."}), 403

        return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

    
    # 🛡️ REQUEST TRACING & METRICS MIDDLEWARE
    @app.before_request
    def start_trace():
        g.start_time = time.time()
        # Respetamos el ID si viene de un API Gateway/Frontend, o creamos uno nuevo
        g.request_id = request.headers.get('X-Request-ID', str(uuid.uuid4()))

    @app.after_request
    def process_response_and_log(response):
        # 🚨 FIX: No tocar las respuestas de Socket.IO para evitar el crash del handshake WSGI
        if request.path.startswith('/socket.io/'):
            return response
        # 1. Cabeceras de Seguridad OWASP Reforzadas
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains; preload'
        response.headers['Referrer-Policy'] = 'no-referrer'
        response.headers['Permissions-Policy'] = 'geolocation=(), camera=(), microphone=()'
        response.headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'; form-action 'none';"

        # 2. Inyectar el Correlation ID para el Frontend
        request_id = getattr(g, 'request_id', None)
        if request_id:
            response.headers['X-Request-ID'] = request_id

        # 3. Structured Logging (Excluyendo polling)
        path = request.path
        if '/api/notifications' not in path and '/comments' not in path:
            process_time_ms = round((time.time() - g.start_time) * 1000, 2) if hasattr(g, 'start_time') else 0
            
            # Usamos extra={} para inyectar llaves clave-valor al JSON final
            zyvora_logger.info(
                "API Request",
                extra={
                    "status_code": response.status_code,
                    "process_time_ms": process_time_ms,
                    "content_length": response.headers.get('Content-Length', 0)
                }
            )

        return response
    register_error_handlers(app)
    with app.app_context():
        db.create_all()

    # ⚙️ INICIALIZAR CRON JOBS
    scheduler = APScheduler()
    scheduler.init_app(app)
    
    scheduler.add_job(
        id='SLA_Breach_Checker', 
        func=check_sla_breaches, 
        args=[app], 
        trigger='interval', 
        minutes=1
    )
    scheduler.start()

    return app

    

if __name__ == '__main__':
    app = create_app()
    # 🚨 CAMBIO CRÍTICO: Envuelve Flask y permite WebSockets en desarrollo local
    socketio.run(app, debug=True, port=5000, allow_unsafe_werkzeug=True)