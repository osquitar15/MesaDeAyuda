import bcrypt
from itsdangerous import URLSafeTimedSerializer
from flask import current_app

# --- 1. FUNCIONES ORIGINALES DE LA FASE 1 (Para encriptar contraseñas) ---

def hash_password(password: str) -> str:
    # Genera un "salt" aleatorio y encripta
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
    return hashed.decode('utf-8')

def check_password(password: str, hashed_password: str) -> bool:
    # Compara la contraseña limpia con el hash de la DB
    return bcrypt.checkpw(password.encode('utf-8'), hashed_password.encode('utf-8'))

# --- 2. NUEVAS FUNCIONES DE LA FASE ACTUAL (Para recuperar contraseñas) ---

def generate_reset_token(user_email):
    # Usa tu SECRET_KEY del .env para firmar el token
    serializer = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
    return serializer.dumps(user_email, salt='password-reset-salt')

def verify_reset_token(token, expiration=900):
    # 900 segundos = 15 minutos de validez
    serializer = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
    try:
        email = serializer.loads(token, salt='password-reset-salt', max_age=expiration)
        return email
    except Exception:
        return None # El token expiró o es inválido