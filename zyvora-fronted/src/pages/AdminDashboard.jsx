import React, { useState, useEffect } from 'react';
import { StatCard } from '../components/ui/StatCard';
import { Ticket, Target, Clock, AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { TicketsByStatusChart } from '../components/analytics/TicketsByStatusChart';
import { TicketTrendsChart } from '../components/analytics/TicketTrendsChart';
import { InvitationsPanel } from '../components/admin/InvitationsPanel';

const AdminDashboard = () => {
    const [metrics, setMetrics] = useState(null);
    const [slaBreaches, setSlaBreaches] = useState([]);
    const [statusChartData, setStatusChartData] = useState([]);
    const [trendsChartData, setTrendsChartData] = useState([]);
    
    const [isLoadingMetrics, setIsLoadingMetrics] = useState(true);
    const [isLoadingBreaches, setIsLoadingBreaches] = useState(true);
    const [isLoadingStatusChart, setIsLoadingStatusChart] = useState(true);
    const [isLoadingTrendsChart, setIsLoadingTrendsChart] = useState(true);

    // Fetch Métricas Globales
    const fetchMetrics = async () => {
        try {
            const response = await api.get('/analytics/dashboard');
            setMetrics(response.data);
        } catch (error) {
            console.error("Error cargando KPIs en AdminDashboard:", error);
        } finally {
            setIsLoadingMetrics(false);
        }
    };

    // Fetch Tickets en Riesgo
    const fetchSlaBreaches = async () => {
        try {
            const response = await api.get('/analytics/sla-breaches');
            setSlaBreaches(response.data.at_risk_tickets || []);
        } catch (error) {
            console.error("Error cargando SLA Breaches:", error);
        } finally {
            setIsLoadingBreaches(false);
        }
    };

    // Fetch Datos de la Gráfica de Dona
    const fetchStatusData = async () => {
        try {
            const response = await api.get('/analytics/tickets-by-status');
            setStatusChartData(response.data);
        } catch (error) {
            console.error("Error cargando datos de estado de tickets:", error);
        } finally {
            setIsLoadingStatusChart(false);
        }
    };

    // Fetch Datos de Tendencias (Nuevo)
    const fetchTrendsData = async () => {
        try {
            const response = await api.get('/analytics/trends');
            setTrendsChartData(response.data);
        } catch (error) {
            console.error("Error cargando datos de tendencias de tickets:", error);
        } finally {
            setIsLoadingTrendsChart(false);
        }
    };

    useEffect(() => {
        fetchMetrics();
        fetchSlaBreaches();
        fetchStatusData();
        fetchTrendsData();
    }, []);

    // Helpers para renderizado seguro
    const renderKpi = (value, suffix = '') => {
        if (isLoadingMetrics) return "Cargando...";
        return value !== undefined && value !== null ? `${value}${suffix}` : "--";
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-8">
            
            {/* Header del Dashboard Analítico */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">Dashboard Analítico</h1>
                <p className="text-muted text-sm mt-1">Métricas globales, estado del sistema y cumplimiento de SLA (Datos Reales).</p>
            </div>

            {/* Sección de KPIs Enterprise */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard 
                    title="Tickets Abiertos" 
                    value={metrics?.tickets?.open} 
                    icon={Ticket} 
                    trend={metrics?.tickets?.open > 10 ? "down" : "up"}
                    trendValue={metrics?.tickets?.total ? `${metrics?.tickets?.total} Totales` : null} 
                    isLoading={isLoadingMetrics}
                />
                <StatCard 
                    title="Cumplimiento SLA (Resolución)" 
                    value={metrics?.sla?.resolution_compliance_pct !== undefined ? `${metrics.sla.resolution_compliance_pct}%` : null} 
                    icon={Target} 
                    trend={metrics?.sla?.resolution_compliance_pct >= 95 ? "up" : "down"} 
                    trendValue="Objetivo: 95%" 
                    isLoading={isLoadingMetrics}
                />
                <StatCard 
                    title="Tiempo Medio Resolución" 
                    value={metrics?.sla?.mttr_mins !== undefined ? `${metrics.sla.mttr_mins} m` : null} 
                    icon={Clock} 
                    isLoading={isLoadingMetrics}
                />
                <StatCard 
                    title="Tickets Vencidos/Críticos" 
                    value={metrics?.sla?.total_breaches} 
                    icon={AlertTriangle} 
                    trend="down" 
                    trendValue="Requieren atención" 
                    isLoading={isLoadingMetrics}
                />
            </div>

            {/* Contenedor Principal de la Capa de Inteligencia SLA */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                
                {/* Panel de Tickets en Riesgo (SLA Breach Intelligence) */}
                <div className="xl:col-span-2 bg-surface p-6 rounded-xl shadow-enterprise border border-border flex flex-col transition-enterprise">
                    <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-sla-danger" />
                        Atención Requerida (SLA Breaches)
                    </h2>
                    
                    {isLoadingBreaches ? (
                        <div className="flex-1 flex flex-col gap-3">
                            <div className="h-12 bg-border/40 animate-pulse rounded-md"></div>
                            <div className="h-12 bg-border/40 animate-pulse rounded-md"></div>
                            <div className="h-12 bg-border/40 animate-pulse rounded-md"></div>
                        </div>
                    ) : slaBreaches.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center bg-background border border-dashed border-border rounded-lg py-8">
                            <span className="text-muted text-sm">¡Excelente! No hay tickets vencidos ni en riesgo crítico.</span>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs text-muted uppercase bg-background border-b border-border">
                                    <tr>
                                        <th className="px-4 py-3">Ticket</th>
                                        <th className="px-4 py-3">Prioridad</th>
                                        <th className="px-4 py-3">Técnico</th>
                                        <th className="px-4 py-3 text-right">Estado SLA</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {slaBreaches.map((ticket) => (
                                        <tr key={ticket.id} className="border-b border-border hover:bg-background/50 transition-colors">
                                            <td className="px-4 py-3 font-medium text-foreground truncate max-w-[200px]">
                                                #{ticket.id} - {ticket.title}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`px-2 py-1 text-xs font-semibold rounded-full 
                                                    ${ticket.system_priority === 'urgente' ? 'bg-sla-danger/10 text-sla-danger' : 
                                                    ticket.system_priority === 'alta' ? 'bg-orange-500/10 text-orange-500' : 
                                                    'bg-blue-500/10 text-blue-500'}`}>
                                                    {ticket.system_priority.toUpperCase()}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-muted">{ticket.tech_name || 'Sin asignar'}</td>
                                            <td className="px-4 py-3 text-right">
                                                <span className={`px-2 py-1 text-xs font-bold rounded-md 
                                                    ${ticket.sla_resolution_status === 'vencido' ? 'bg-sla-danger text-white' : 
                                                    ticket.sla_resolution_status === 'por_vencer' ? 'bg-orange-500 text-white' : 
                                                    'bg-surface border border-border text-foreground'}`}>
                                                    {ticket.sla_resolution_status.replace('_', ' ').toUpperCase()}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Gráfica de Distribución de Estados */}
                <div className="bg-surface p-6 rounded-xl shadow-enterprise border border-border min-h-[300px] flex flex-col transition-enterprise">
                    <h2 className="text-lg font-semibold text-foreground mb-4">Distribución por Estado</h2>
                    
                    {isLoadingStatusChart ? (
                        <div className="flex-1 flex items-center justify-center bg-background border border-dashed border-border rounded-lg">
                            <div className="animate-pulse flex flex-col items-center">
                                <div className="w-32 h-32 rounded-full border-4 border-border/40"></div>
                                <span className="text-muted text-sm mt-4">Cargando gráfica...</span>
                            </div>
                        </div>
                    ) : statusChartData.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center bg-background border border-dashed border-border rounded-lg">
                            <span className="text-muted text-sm">No hay datos suficientes.</span>
                        </div>
                    ) : (
                        <div className="flex-1 w-full h-full min-h-[250px] flex items-center justify-center">
                            <TicketsByStatusChart data={statusChartData} />
                        </div>
                    )}
                </div>

                {/* NUEVO: Gráfica de Tendencia de Tickets */}
                <div className="xl:col-span-3 bg-surface p-6 rounded-xl shadow-enterprise border border-border min-h-[350px] flex flex-col transition-enterprise mt-4">
                    <h2 className="text-lg font-semibold text-foreground mb-4">Volumen y Resolución (Últimos 7 días)</h2>
                    
                    {isLoadingTrendsChart ? (
                        <div className="flex-1 flex items-center justify-center bg-background border border-dashed border-border rounded-lg">
                            <div className="animate-pulse w-full h-full flex items-end gap-2 p-4">
                                <div className="flex-1 bg-border/40 h-1/4 rounded-t-md"></div>
                                <div className="flex-1 bg-border/40 h-2/4 rounded-t-md"></div>
                                <div className="flex-1 bg-border/40 h-1/3 rounded-t-md"></div>
                                <div className="flex-1 bg-border/40 h-3/4 rounded-t-md"></div>
                                <div className="flex-1 bg-border/40 h-1/2 rounded-t-md"></div>
                            </div>
                        </div>
                    ) : trendsChartData.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center bg-background border border-dashed border-border rounded-lg">
                            <span className="text-muted text-sm">No hay actividad en la última semana.</span>
                        </div>
                    ) : (
                        <div className="flex-1 w-full h-full min-h-[250px] mt-4">
                            <TicketTrendsChart data={trendsChartData} />
                        </div>
                    )}
                </div>

            </div> 
                {/* NUEVO PANEL DE INVITACIONES */}
                <div className="mt-8">
                    <InvitationsPanel />
                </div>
        </div>
    );
};

export default AdminDashboard;