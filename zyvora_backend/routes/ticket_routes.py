from flask import Blueprint
from controllers.ticket_controller import create_ticket, get_tickets, get_ticket, update_ticket_status, add_comment, get_comments, upload_ticket_attachment, get_ticket_history
from controllers.ticket_controller import update_ticket_priority

ticket_bp = Blueprint('tickets', __name__)

ticket_bp.route('/', methods=['POST'], strict_slashes=False)(create_ticket)
ticket_bp.route('/', methods=['GET'], strict_slashes=False)(get_tickets)
ticket_bp.route('/<int:ticket_id>', methods=['GET'], strict_slashes=False)(get_ticket)
ticket_bp.route('/<int:ticket_id>/status', methods=['PUT'], strict_slashes=False)(update_ticket_status)
ticket_bp.route('/<int:ticket_id>/comments', methods=['POST'], strict_slashes=False)(add_comment)
ticket_bp.route('/<int:ticket_id>/comments', methods=['GET'], strict_slashes=False)(get_comments)
ticket_bp.route('/<int:ticket_id>/attachments', methods=['POST'], strict_slashes=False)(upload_ticket_attachment)
ticket_bp.route('/<int:ticket_id>/history', methods=['GET'], strict_slashes=False)(get_ticket_history)
ticket_bp.route('/<int:ticket_id>/status', methods=['PUT'], strict_slashes=False)(update_ticket_status)
ticket_bp.route('/<int:ticket_id>/priority', methods=['PUT'], strict_slashes=False)(update_ticket_priority)