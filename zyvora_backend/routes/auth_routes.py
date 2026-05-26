from flask import Blueprint
from controllers.auth_controller import (
    login, register, generate_invite_code, 
    forgot_password, reset_password, logout, refresh,
    validate_invitation_link, get_all_invitations
)

auth_bp = Blueprint('auth', __name__)

auth_bp.route('/register', methods=['POST'], strict_slashes=False)(register)
auth_bp.route('/login', methods=['POST'], strict_slashes=False)(login)
auth_bp.route('/generate-code', methods=['POST'], strict_slashes=False)(generate_invite_code)
auth_bp.route('/forgot-password', methods=['POST'], strict_slashes=False)(forgot_password)
auth_bp.route('/reset-password/<token>', methods=['POST'], strict_slashes=False)(reset_password)
auth_bp.route('/logout', methods=['POST'], strict_slashes=False)(logout)
auth_bp.route('/refresh', methods=['POST'], strict_slashes=False)(refresh)
auth_bp.route('/invitations', methods=['GET'], strict_slashes=False)(get_all_invitations)
auth_bp.route('/invitations/validate', methods=['GET'], strict_slashes=False)(validate_invitation_link)