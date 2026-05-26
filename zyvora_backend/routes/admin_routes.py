from flask import Blueprint
from controllers.admin_controller import get_users, manage_user, reset_user_password_admin

admin_bp = Blueprint('admin', __name__)

admin_bp.route('/users', methods=['GET'], strict_slashes=False)(get_users)
admin_bp.route('/users/<int:user_id>', methods=['PUT', 'DELETE'], strict_slashes=False)(manage_user)
admin_bp.route('/users/<int:user_id>/reset-password', methods=['PUT'], strict_slashes=False)(reset_user_password_admin)

