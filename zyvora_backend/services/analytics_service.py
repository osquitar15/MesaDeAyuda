from utils.db import db
from models.ticket import Ticket
from models.ticket_metric import TicketMetric
from sqlalchemy import func, case
from datetime import datetime, timedelta, timezone

class AnalyticsService:
    @staticmethod
    def get_dashboard_metrics():
        # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        # 1. OPTIMIZACIÓN: MÉTRICAS DE TICKETS EN 1 SOLA QUERY
        # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        ticket_stats = db.session.query(
            func.count(Ticket.id).label('total'),
            func.sum(case((Ticket.status.notin_(['resuelto', 'cerrado']), 1), else_=0)).label('open')
        ).one()

        total_tickets = ticket_stats.total or 0
        abiertos = int(ticket_stats.open or 0)
        resueltos = total_tickets - abiertos

        # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        # 2. OPTIMIZACIÓN: MÉTRICAS SLA EN 1 SOLA QUERY
        # ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        metric_stats = db.session.query(
            func.count(TicketMetric.id).label('total_metrics'),
            func.sum(case((TicketMetric.resolution_breached == True, 1), else_=0)).label('res_breached'),
            func.sum(case((TicketMetric.first_response_breached == True, 1), else_=0)).label('fr_breached'),
            func.avg(TicketMetric.time_to_first_response_mins).label('mtta'),
            func.avg(TicketMetric.time_to_resolution_mins).label('mttr')
        ).one()

        total_metrics = metric_stats.total_metrics or 0
        res_breached = int(metric_stats.res_breached or 0)
        fr_breached = int(metric_stats.fr_breached or 0)

        if total_metrics > 0:
            res_compliance = round(((total_metrics - res_breached) / total_metrics * 100), 1)
            fr_compliance = round(((total_metrics - fr_breached) / total_metrics * 100), 1)
            mtta = metric_stats.mtta or 0
            mttr = metric_stats.mttr or 0
        else:
            res_compliance, fr_compliance, mtta, mttr = 100.0, 100.0, 0, 0

        return {
            "tickets": {
                "total": total_tickets,
                "open": abiertos,
                "resolved": resueltos
            },
            "sla": {
                "resolution_compliance_pct": res_compliance,
                "first_response_compliance_pct": fr_compliance,
                "total_breaches": res_breached + fr_breached,
                "mtta_mins": round(mtta, 2),
                "mttr_mins": round(mttr, 2)
            }
        }, 200

    @staticmethod
    def get_at_risk_tickets(limit=5):
        """
        NUEVO: SLA Breach Intelligence. 
        Detecta tickets abiertos que están vencidos o más próximos a vencer.
        """
        now = datetime.now(timezone.utc)
        
        # Obtenemos los tickets abiertos, ordenados por fecha de vencimiento ascendente
        tickets = db.session.query(Ticket).filter(
            Ticket.status.notin_(['resuelto', 'cerrado']),
            Ticket.resolution_due_at != None
        ).order_by(Ticket.resolution_due_at.asc()).limit(limit).all()

        at_risk_list = []
        for t in tickets:
            # Reutilizamos tu método de cálculo de estado para el frontend
            sla_status = t.calculate_sla_status('resolution')
            
            # Solo enviamos tickets que requieren atención
            if sla_status in ['vencido', 'por_vencer', 'en_tiempo']:
                data = t.serialize()
                # Removemos campos pesados (como attachments) para el widget del dashboard
                data.pop('attachments', None)
                data.pop('description', None)
                at_risk_list.append(data)

        return {"at_risk_tickets": at_risk_list}, 200
    
    @staticmethod
    def get_tickets_by_status():
        # Query optimizada para el gráfico de dona
        results = db.session.query(
            Ticket.status,
            func.count(Ticket.id).label('value')
        ).group_by(Ticket.status).all()
        
        # Mapeo a colores corporativos estándar
        status_map = {
            'abierto': '#3b82f6',    # Azul
            'asignado': '#f59e0b',   # Naranja
            'resuelto': '#10b981',   # Verde
            'cerrado': '#6b7280'     # Gris
        }
        
        return [
            {
                "name": r.status.capitalize(),
                "value": r.value,
                "fill": status_map.get(r.status, '#6b7280')
            } for r in results
        ], 200
    
    @staticmethod
    def get_ticket_trends(days=7):
        """
        Calcula la tendencia de tickets creados vs resueltos en los últimos N días.
        Procesamiento optimizado O(n) evitando consultas N+1.
        """
        now_utc = datetime.now(timezone.utc)
        # Normalizamos la fecha de inicio al principio del día
        start_date = (now_utc - timedelta(days=days-1)).replace(hour=0, minute=0, second=0, microsecond=0)

        # 1. Ejecutar una única query ultra-ligera (solo traemos las fechas)
        results = db.session.query(
            Ticket.created_at,
            Ticket.resolved_at
        ).filter(
            Ticket.created_at >= start_date
        ).all()

        # 2. Construir la base del eje X (para garantizar que no haya "huecos" en los días)
        trend_map = {}
        for i in range(days):
            current = start_date + timedelta(days=i)
            day_str = current.strftime('%d %b') # Ej: "15 May"
            trend_map[day_str] = {
                "name": day_str,
                "creados": 0,
                "resueltos": 0
            }

        # 3. Agrupar la data en memoria (mucho más rápido que generar series en SQL genérico)
        for r in results:
            # Procesar creados
            if r.created_at:
                c_day = r.created_at.strftime('%d %b')
                if c_day in trend_map:
                    trend_map[c_day]["creados"] += 1
            
            # Procesar resueltos
            if r.resolved_at:
                r_day = r.resolved_at.strftime('%d %b')
                if r_day in trend_map:
                    trend_map[r_day]["resueltos"] += 1

        # Retornar como lista para el Recharts
        return list(trend_map.values()), 200