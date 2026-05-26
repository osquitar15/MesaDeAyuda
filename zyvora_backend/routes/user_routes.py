from flask import Blueprint
user_bp = Blueprint('users', __name__)
from controllers.user_controller import update_profile, change_password, get_profile, upload_avatar, get_security_dashboard, revoke_all_sessions, serve_avatar


user_bp.route('/profile', methods=['GET'], strict_slashes=False)(get_profile)
user_bp.route('/profile', methods=['PUT'], strict_slashes=False)(update_profile)
user_bp.route('/password', methods=['PUT'], strict_slashes=False)(change_password)
user_bp.route('/avatar', methods=['POST'], strict_slashes=False)(upload_avatar)
user_bp.route('/security/dashboard', methods=['GET'], strict_slashes=False)(get_security_dashboard)
user_bp.route('/security/revoke-all', methods=['POST'], strict_slashes=False)(revoke_all_sessions)
user_bp.route('/avatar/<path:filename>', methods=['GET'], strict_slashes=False)(serve_avatar)