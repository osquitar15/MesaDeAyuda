# Archivo: utils/db_telemetry.py
import time
import logging
from sqlalchemy import event, exc
from sqlalchemy.engine import Engine

zyvora_logger = logging.getLogger('zyvora')

def setup_db_telemetry():
    """
    Inyecta listeners en el Engine de SQLAlchemy para observabilidad
    de consultas lentas y resiliencia contra Serverless Postgres (Neon).
    """
    
    # 1. Monitoreo de Slow Queries
    @event.listens_for(Engine, "before_cursor_execute")
    def before_cursor_execute(conn, cursor, statement, parameters, context, executemany):
        # Guardamos el timestamp exacto milisegundos antes de que viaje por la red
        conn.info.setdefault('query_start_time', []).append(time.time())

    @event.listens_for(Engine, "after_cursor_execute")
    def after_cursor_execute(conn, cursor, statement, parameters, context, executemany):
        time_list = conn.info.setdefault('query_start_time', [])
        if time_list:
            start_time = time_list.pop(-1)
            total_time_ms = (time.time() - start_time) * 1000
            
            # Alerta si la DB tarda más de 300ms
            if total_time_ms > 300:
                # Truncamos el statement a 200 caracteres y NO logueamos los 'parameters' 
                # para evitar filtrar contraseñas o PII (Personally Identifiable Information) en los logs.
                zyvora_logger.warning(
                    "Slow Database Query", 
                    extra={
                        "query_time_ms": round(total_time_ms, 2),
                        "statement": statement.strip().replace('\n', ' ')[:200] + "..." 
                    }
                )

    # 2. Resiliencia del Connection Pool (Neon Drop Protection)
    @event.listens_for(Engine, "checkout")
    def checkout_listener(dbapi_connection, connection_record, connection_proxy):
        try:
            # Verificamos si la conexión sigue viva ANTES de dársela a una petición de Flask
            cursor = dbapi_connection.cursor()
            cursor.execute("SELECT 1")
            cursor.close()
        except Exception as e:
            # Si esto ocurre, Neon durmió la base de datos o hubo un micro-corte de red.
            zyvora_logger.warning(
                "Neon DB Connection Dropped (Cold Start/Timeout). Forcing pool recycle.", 
                extra={"error": str(e)}
            )
            # Lanzar DisconnectionError le indica a SQLAlchemy que destruya esta 
            # conexión silenciosamente y cree una nueva, salvando la petición del usuario.
            raise exc.DisconnectionError()

    @event.listens_for(Engine, "invalidate")
    def invalidate_listener(dbapi_connection, connection_record, connection_proxy):
        zyvora_logger.error("SQLAlchemy Connection Pool Invalidate Triggered - Recuperando pool")