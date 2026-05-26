import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

class Config:
    # --- 🗄️ BASE DE DATOS ---
    SECRET_KEY = os.getenv('SECRET_KEY')
    SQLALCHEMY_DATABASE_URI = os.getenv('DATABASE_URI')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # 🚨 FIX: Resiliencia para bases de datos Serverless (Evita Error 500 por desconexión en Neon)
    if SQLALCHEMY_DATABASE_URI and SQLALCHEMY_DATABASE_URI.startswith('sqlite'):
        # SQLite no soporta pool_size ni max_overflow
        SQLALCHEMY_ENGINE_OPTIONS = {}
    else:
        # Configuración Enterprise para PostgreSQL
        SQLALCHEMY_ENGINE_OPTIONS = {
            'pool_size': 10,
            'max_overflow': 20,
            'pool_recycle': 1800,  # Reciclar conexiones cada 30 min (crucial para Neon)
            'pool_pre_ping': True, # Verificar que la conexión sigue viva antes de usarla
        }
    
# --- 🔐 SEGURIDAD JWT Y SESIONES ENTERPRISE ---
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY')
    JWT_TOKEN_LOCATION = ['cookies']
    
    is_production = os.environ.get('RENDER') is not None
    JWT_COOKIE_SECURE = is_production 
    JWT_COOKIE_SAMESITE = 'None' if is_production else 'Lax'
    
    # 🛡️ PROTECCIÓN CSRF ACTIVADA (Double Submit Cookie)
    JWT_COOKIE_CSRF_PROTECT = True
    
    # 🚀 FIX PARA VERCEL/RENDER: Sincronización con Axios
    # Le decimos a Flask cómo Axios llamará al encabezado por defecto
    JWT_ACCESS_CSRF_HEADER_NAME = "X-CSRF-Token"
    JWT_REFRESH_CSRF_HEADER_NAME = "X-CSRF-Token"
    
    # Session Lifecycle
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=15) 
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=7)

   # --- 📧 CONFIGURACIÓN DE CORREO ---
    MAIL_SERVER = 'smtp.gmail.com'
    MAIL_PORT = 465
    MAIL_USE_TLS = False  # Apagado estrictamente para evitar bloqueos
    MAIL_USE_SSL = True   # Forzado estrictamente para el puerto 465
    MAIL_USERNAME = os.getenv('MAIL_USERNAME')
    MAIL_PASSWORD = os.getenv('MAIL_PASSWORD')
    MAIL_DEFAULT_SENDER = os.getenv('MAIL_DEFAULT_SENDER')