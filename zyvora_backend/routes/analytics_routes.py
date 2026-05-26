from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models.user import User
from services.analytics_service import AnalyticsService

analytics_bp = Blueprint('analytics', __name__)

@analytics_bp.route('/dashboard', methods=['GET'])
@jwt_required()
def get_dashboard():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)

    # 🛡️ SEGURIDAD: Solo admins y técnicos pueden ver el dashboard
    if not user or user.role not in ['admin', 'tech']:
        return jsonify({"error": "Acceso denegado. Se requieren permisos de administrador o técnico."}), 403

    response, status_code = AnalyticsService.get_dashboard_metrics()
    return jsonify(response), status_code

@analytics_bp.route('/sla-breaches', methods=['GET'])
@jwt_required()
def get_sla_breaches():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)

    if not user or user.role not in ['admin', 'tech']:
        return jsonify({"error": "Acceso denegado."}), 403

    # Traemos el Top 5 de tickets más críticos
    response, status_code = AnalyticsService.get_at_risk_tickets(limit=5)
    return jsonify(response), status_code

@analytics_bp.route('/tickets-by-status', methods=['GET'])
@jwt_required()
def get_tickets_by_status():
    data, status_code = AnalyticsService.get_tickets_by_status()
    return jsonify(data), status_code

@analytics_bp.route('/trends', methods=['GET'])
@jwt_required()
def get_ticket_trends():
    # Por defecto 7 días, podrías pasarlo por query param después: request.args.get('days')
    data, status_code = AnalyticsService.get_ticket_trends(days=7)
    return jsonify(data), status_code