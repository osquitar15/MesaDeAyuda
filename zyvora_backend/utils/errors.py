# Archivo: utils/errors.py
from flask import jsonify, g
from werkzeug.exceptions import HTTPException
from sqlalchemy.exc import SQLAlchemyError
import logging

zyvora_logger = logging.getLogger('zyvora')

def register_error_handlers(app):
    @app.errorhandler(Exception)
    def handle_exception(e):
        # 1. Errores HTTP controlados (404, 429, 401, etc.)
        if isinstance(e, HTTPException):
            zyvora_logger.warning(
                "HTTP Error", 
                extra={"status_code": e.code, "error_detail": e.description}
            )
            return jsonify({"error": e.description}), e.code
        
        # 2. Errores de Base de Datos (Caída de Neon, constraints fallidos)
        if isinstance(e, SQLAlchemyError):
            zyvora_logger.error("Database Error", exc_info=True)
            return jsonify({
                "error": "Error interno de base de datos",
                "reference_id": getattr(g, "request_id", "unknown")
            }), 500

        # 3. Crash total (Errores de sintaxis, variables nulas, etc.)
        zyvora_logger.critical("Unhandled Exception", exc_info=True)
        
        return jsonify({
            "error": "Error interno del servidor",
            "reference_id": getattr(g, "request_id", "unknown")
        }), 500