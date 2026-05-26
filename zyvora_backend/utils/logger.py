# Archivo: utils/logger.py
import logging
import json
from datetime import datetime, timezone
from flask import g, request, has_request_context

class EnterpriseJSONFormatter(logging.Formatter):
    """
    Formateador que convierte todos los logs de Flask en JSON estructurado.
    Automáticamente inyecta el Correlation ID y contexto HTTP si existe.
    """
    # Atributos estándar de Python logging que ignoramos para los campos dinámicos
    STANDARD_ATTRS = {
        'args', 'asctime', 'created', 'exc_info', 'exc_text', 'filename',
        'funcName', 'levelname', 'levelno', 'lineno', 'module',
        'msecs', 'message', 'msg', 'name', 'pathname', 'process',
        'processName', 'relativeCreated', 'stack_info', 'thread', 'threadName'
    }

    def format(self, record):
        log_record = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        
        # Inyectar Correlation ID y contexto HTTP de Flask
        if has_request_context():
            log_record["request_id"] = getattr(g, "request_id", "system")
            log_record["method"] = request.method
            log_record["path"] = request.path
            log_record["ip"] = request.remote_addr

        # Capturar campos dinámicos enviados mediante `extra={...}`
        for key, value in record.__dict__.items():
            if key not in self.STANDARD_ATTRS:
                log_record[key] = value

        # Stacktrace seguro para la subfase 2
        if record.exc_info:
            log_record["error_trace"] = self.formatException(record.exc_info)

        return json.dumps(log_record)

def setup_enterprise_logger():
    # 1. Limpiar los handlers por defecto de Flask/Werkzeug
    for handler in logging.root.handlers[:]:
        logging.root.removeHandler(handler)

    # 2. Crear nuestro handler por consola con el JSON Formatter
    handler = logging.StreamHandler()
    handler.setFormatter(EnterpriseJSONFormatter())
    
    # 3. Configurar el logger raíz
    root_logger = logging.getLogger()
    root_logger.setLevel(logging.INFO)
    root_logger.addHandler(handler)
    
    # 4. Silenciar Werkzeug (que genera logs en texto plano)
    werkzeug_logger = logging.getLogger('werkzeug')
    werkzeug_logger.setLevel(logging.ERROR)
    werkzeug_logger.disabled = True  # <-- AÑADIR ESTO: Apaga el logger incluso en debug=True
    
    return logging.getLogger('zyvora')