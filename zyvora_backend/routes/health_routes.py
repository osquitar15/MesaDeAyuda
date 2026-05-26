from flask import Blueprint, jsonify
from utils.db import db
from sqlalchemy import text
import time

health_bp = Blueprint('health', __name__)

# Registramos el momento exacto en que el servidor Flask arrancó
START_TIME = time.time()

@health_bp.route('', methods=['GET'])
def health_check():
    """Endpoint de salud Enterprise para Load Balancers y Monitoreo"""
    status = {
        "status": "healthy",
        "uptime_seconds": round(time.time() - START_TIME, 2),
        "database": "unknown"
    }
    
    # Verificación estricta de la conexión a PostgreSQL
    try:
        # Ejecutamos una consulta ultra ligera para validar que Neon está vivo
        db.session.execute(text('SELECT 1'))
        status["database"] = "connected"
    except Exception as e:
        # Si la BD no responde, el nodo entero se marca como enfermo
        status["status"] = "unhealthy"
        status["database"] = "disconnected"
        status["error_trace"] = str(e)
        return jsonify(status), 503 # 503: Service Unavailable
        
    return jsonify(status), 200