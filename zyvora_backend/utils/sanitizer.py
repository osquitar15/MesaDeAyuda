import bleach

def sanitize_html(text):
    """
    Escudo Enterprise Anti-XSS (Cross-Site Scripting).
    Destruye scripts maliciosos pero permite ciertas etiquetas básicas 
    si decides implementar un editor "Rich Text" en el futuro.
    """
    if not text:
        return text
    
    # 🛡️ Solo permitimos etiquetas y atributos básicos inofensivos
    allowed_tags = ['b', 'i', 'u', 'em', 'strong', 'a', 'br', 'p', 'ul', 'ol', 'li']
    allowed_attributes = {'a': ['href', 'title', 'target']}

    # Limpiamos el texto
    clean_text = bleach.clean(
        str(text),
        tags=allowed_tags,
        attributes=allowed_attributes,
        strip=True # strip=True elimina por completo el <script> en lugar de escapar la palabra
    )
    
    return clean_text