# Archivo: zyvora-backend/schemas/comment_schema.py
from marshmallow import Schema, fields
from datetime import timezone # 🚀 IMPORTAMOS TIMEZONE

class CommentSchema(Schema):
    id = fields.Int(dump_only=True)
    text = fields.Str(required=True)
    
    # 🚀 MAGIA CORREGIDA: Usamos un método para forzar la 'Z' como en el resto del sistema
    created_at = fields.Method("get_formatted_date", dump_only=True)
    
    user_id = fields.Int(required=True)
    ticket_id = fields.Int(required=True)
    
    author_name = fields.Method("get_author_name")
    author_role = fields.Method("get_author_role")

    # --- Métodos de formateo ---
    def get_formatted_date(self, obj):
        dt = obj.created_at
        if not dt:
            return None
        # Si SQLite nos devuelve la fecha sin timezone, la forzamos a UTC
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        # Devolvemos el formato exacto que React y los navegadores necesitan
        return dt.isoformat().replace('+00:00', 'Z')

    def get_author_name(self, obj):
        return obj.author.username if obj.author else 'Desconocido'

    def get_author_role(self, obj):
        return obj.author.role if obj.author else 'client'

# Instancias listas para usar
comment_schema = CommentSchema() 
comments_schema = CommentSchema(many=True)