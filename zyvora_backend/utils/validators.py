import re

def validate_password_strength(password):
    """
    Validación de grado Enterprise.
    Garantiza que contraseñas que parecen complejas (ej. HELLO123*)
    sean rechazadas si les falta un componente vital como la minúscula.
    """
    if len(password) < 8:
        return False, "La contraseña debe tener al menos 8 caracteres."
    if not re.search(r"[A-Z]", password):
        return False, "La contraseña debe contener al menos una letra mayúscula."
    if not re.search(r"[a-z]", password):
        return False, "La contraseña debe contener al menos una letra minúscula."
    if not re.search(r"\d", password):
        return False, "La contraseña debe contener al menos un número."
    if not re.search(r"[^A-Za-z0-9]", password):
        return False, "La contraseña debe contener al menos un símbolo especial (!@#$%^&*)."
    
    return True, ""