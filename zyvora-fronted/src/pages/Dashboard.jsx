import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext'; 
import { useNotificationStore } from '../store/useNotificationStore';
import { Button } from '../components/ui/Button';
import api from '../services/api.js';
import { 
  ShieldCheck, Ticket, Clock, AlertTriangle, 
  Plus, Sparkles, Activity, Settings, HelpCircle,
  ChevronRight, CheckCircle2, MessageSquare
} from 'lucide-react';

// --- UTILIDADES ---
const formatTimeAgo = (dateString) => {
  if (!dateString) return 'Recientemente';
  const date = new Date(dateString);
  const seconds = Math.round((new Date() - date) / 1000);
  const minutes = Math.round(seconds / 60);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);

  if (seconds < 60) return 'Hace unos segundos';
  if (minutes < 60) return `Hace ${minutes} min`;
  if (hours < 24) return `Hace ${hours} h`;
  return `Hace ${days} d`;
};

// --- SUBCOMPONENTES DE UI ---
const SkeletonMetric = () => (
  <div className="animate-pulse flex flex-col gap-2">
    <div className="h-8 w-16 bg-muted/20 rounded-md"></div>
    <div className="h-3 w-24 bg-muted/20 rounded-md"></div>
  </div>
);

const KPICard = ({ title, value, subtitle, icon: Icon, colorClass, isLoading }) => (
  <div className="relative p-5 sm:p-6 bg-surface border border-border rounded-2xl shadow-sm transition-all duration-300 hover:shadow-md hover:border-border/80 group overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-transparent to-muted/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
    <div className="relative z-10 flex justify-between items-start mb-4">
      <h3 className="text-sm font-medium text-muted">{title}</h3>
      <div className={`p-2 rounded-lg bg-surface border border-border shadow-sm ${colorClass}`}>
        <Icon className="w-4 h-4" />
      </div>
    </div>
    <div className="relative z-10">
      {isLoading ? <SkeletonMetric /> : (
        <>
          <p className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">{value}</p>
          <p className="text-xs text-muted mt-1.5">{subtitle}</p>
        </>
      )}
    </div>
  </div>
);

const QuickActionCard = ({ title, description, icon: Icon, onClick }) => (
  <button 
    onClick={onClick}
    className="flex items-start gap-4 p-4 text-left bg-surface border border-border rounded-xl transition-all duration-200 hover:border-primary/40 hover:shadow-sm hover:bg-muted/5 group w-full"
  >
    <div className="p-2.5 rounded-lg bg-background border border-border group-hover:bg-primary/10 group-hover:text-primary transition-colors text-muted">
      <Icon className="w-5 h-5" />
    </div>
    <div>
      <h4 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{title}</h4>
      <p className="text-xs text-muted mt-0.5">{description}</p>
    </div>
  </button>
);

// --- COMPONENTE PRINCIPAL ---
export default function Dashboard() {
  const { user } = useAuth();
  const { socket } = useSocket(); 
  const navigate = useNavigate();
  const { notifications, fetchNotifications } = useNotificationStore(); 
  
  const [selectedRole, setSelectedRole] = useState('client');
  const [generatedCode, setGeneratedCode] = useState(null);
  const [adminError, setAdminError] = useState(null);
  
  const [metrics, setMetrics] = useState(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(true);
  const [clientTickets, setClientTickets] = useState([]);
  const [isLoadingTickets, setIsLoadingTickets] = useState(true);

  // 1. Cargar notificaciones globales (para el timeline)
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // 2. Cargar métricas (solo si es admin o tech)
  const fetchDashboardMetrics = async () => {
    try {
      const response = await api.get('/analytics/dashboard');
      setMetrics(response.data.data || response.data);
    } catch (error) {
      console.error("Error al cargar KPIs:", error);
    } finally {
      setIsLoadingMetrics(false);
    }
  };

  const fetchClientTickets = async () => {
    try {
      const response = await api.get('/tickets'); // O la ruta correcta si es diferente
      // Dependiendo de cómo responda tu backend (lista directa o en una propiedad)
      const ticketsData = response.data?.tickets || response.data?.data || response.data || [];
      // Tomamos solo los últimos 4 para no saturar el widget
      setClientTickets(Array.isArray(ticketsData) ? ticketsData.slice(0, 4) : []);
    } catch (error) {
      console.error("Error al cargar tickets del cliente:", error);
    } finally {
      setIsLoadingTickets(false);
    }
  };

  // 👇 ACTUALIZADO: Manejo de carga según el rol
  useEffect(() => {
    if (user?.role === 'admin' || user?.role === 'tech') {
      fetchDashboardMetrics();
    } else if (user?.role === 'client') {
      fetchClientTickets();
    } else {
      setIsLoadingMetrics(false);
      setIsLoadingTickets(false);
    }
  }, [user]);

  useEffect(() => {
    if (user?.role === 'admin' || user?.role === 'tech') {
      fetchDashboardMetrics();
    } else {
      setIsLoadingMetrics(false);
    }
  }, [user]);

  // 3. WebSockets para refresco en tiempo real
  useEffect(() => {
    if (!socket) return;
    
    const handleRemoteUpdate = () => {
      fetchDashboardMetrics();
      fetchNotifications(); // Refrescar timeline si hay un cambio real
    };

    socket.on('ticket_updated', handleRemoteUpdate);
    socket.on('sla_breached', handleRemoteUpdate);
    socket.on('refresh_comments', handleRemoteUpdate);

    return () => {
      socket.off('ticket_updated', handleRemoteUpdate);
      socket.off('sla_breached', handleRemoteUpdate);
      socket.off('refresh_comments', handleRemoteUpdate);
    };
  }, [socket, fetchNotifications]);

  // Transformación de datos para el Timeline (Máximo 4 items)
  const recentActivities = notifications.slice(0, 4).map(notif => {
    const text = notif.message || notif.title || 'Nueva actualización en el sistema';
    const contentLower = text.toLowerCase();
    
    let icon = Activity;
    let color = 'text-primary';

    if (contentLower.includes('resuelto') || contentLower.includes('completado') || contentLower.includes('éxito')) {
      icon = CheckCircle2; color = 'text-success';
    } else if (contentLower.includes('sla') || contentLower.includes('riesgo') || contentLower.includes('urgente')) {
      icon = AlertTriangle; color = 'text-warning';
    } else if (contentLower.includes('comentó') || contentLower.includes('respuesta')) {
      icon = MessageSquare; color = 'text-info';
    }

    return {
      id: notif.id,
      text: text,
      time: formatTimeAgo(notif.created_at),
      icon: icon,
      color: color
    };
  });

  const handleGenerateCode = async () => {
    setAdminError(null);
    setGeneratedCode(null);
    try {
      const response = await api.post('/auth/generate-code', { role: selectedRole });
      setGeneratedCode(response.data.code);
    } catch (error) {
      setAdminError(error.response?.data?.error || "Error al generar código");
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500 pb-12">
      
      {/* 1️⃣ HERO SECTION ENTERPRISE */}
      <section className="relative overflow-hidden rounded-2xl bg-surface border border-border p-8 sm:p-10 shadow-sm">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-primary/10 blur-3xl rounded-full pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground flex items-center gap-3">
              Hola, {user?.username} <span className="animate-pulse origin-bottom-right">👋</span>
            </h1>
            <p className="text-muted text-base sm:text-lg max-w-xl">
              {user?.role === 'client' 
                ? "¿En qué te podemos ayudar hoy? Gestiona tus solicitudes y mantente al tanto de tus tickets." 
                : "Centro de mando operativo. El sistema está operando y bajo monitoreo."}
            </p>
          </div>

          <button
            onClick={() => navigate('/tickets/new')}
            className="group relative inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-primary-foreground bg-primary rounded-xl overflow-hidden transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-primary/20 ring-1 ring-primary/50 shrink-0"
          >
            <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent group-hover:animate-[shimmer_1.5s_infinite]"></div>
            <Plus className="w-5 h-5 transition-transform group-hover:rotate-90 duration-300" />
            <span>Crear Ticket</span>
            <Sparkles className="w-4 h-4 opacity-70" />
          </button>
        </div>
      </section>

      {/* CONTENIDO PRINCIPAL EN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* COLUMNA IZQUIERDA */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* VISTA CLIENTE: Panel de control personal */}
          {user?.role === 'client' && (
            <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col h-full min-h-[400px]">
              <div className="p-6 border-b border-border flex justify-between items-center bg-muted/5">
                <div>
                  <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                    <Ticket className="w-5 h-5 text-primary" />
                    Tus Solicitudes Recientes
                  </h3>
                  <p className="text-sm text-muted mt-1">Monitorea el estado de tus tickets activos.</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => navigate('/tickets')} className="hidden sm:flex text-xs">
                  Ver historial completo
                </Button>
              </div>
              
              <div className="flex-1 flex flex-col overflow-hidden">
                {isLoadingTickets ? (
                  // Esqueleto de carga
                  <div className="p-6 space-y-4">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="animate-pulse flex gap-4 items-center">
                        <div className="w-10 h-10 bg-muted/20 rounded-lg"></div>
                        <div className="flex-1 space-y-2">
                          <div className="h-4 bg-muted/20 rounded w-1/3"></div>
                          <div className="h-3 bg-muted/20 rounded w-1/4"></div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : clientTickets.length === 0 ? (
                  // Empty State original (El que vimos en la imagen)
                  <div className="p-6 flex-1 flex flex-col justify-center items-center text-center space-y-4 animate-in fade-in duration-500">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-2">
                      <Ticket className="w-8 h-8 text-primary opacity-80" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-1">No tienes tickets activos</h4>
                      <p className="text-muted text-sm max-w-sm mx-auto">
                        Parece que todo está funcionando perfectamente. Si necesitas ayuda, puedes crear una nueva solicitud.
                      </p>
                    </div>
                    <Button onClick={() => navigate('/tickets/new')} className="mt-2">
                      <Plus className="w-4 h-4 mr-2" /> Crear tu primer ticket
                    </Button>
                  </div>
                ) : (
                  // Lista dinámica de tickets
                  <div className="divide-y divide-border overflow-y-auto">
                    {clientTickets.map((ticket) => (
                      <div key={ticket.id} className="p-4 sm:p-6 hover:bg-muted/5 transition-colors group flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 animate-in slide-in-from-bottom-2 duration-300">
                        <div className="flex items-start gap-4">
                          <div className="p-2.5 rounded-lg bg-surface border border-border group-hover:border-primary/30 group-hover:text-primary text-muted transition-colors mt-0.5">
                            <Ticket className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors cursor-pointer" onClick={() => navigate(`/tickets/${ticket.id}`)}>
                              {ticket.title || `Ticket #${ticket.id}`}
                            </h4>
                            <div className="flex items-center gap-2 mt-1.5 text-xs text-muted">
                              <span className="font-mono bg-muted/10 px-1.5 py-0.5 rounded text-[10px]">#{ticket.id}</span>
                              <span>•</span>
                              <span>{formatTimeAgo(ticket.created_at)}</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                          {/* Badge de estado (puedes ajustar los colores según los estados de tu BD) */}
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-surface border border-border text-foreground">
                            {ticket.status || 'Abierto'}
                          </span>
                          
                          <Button variant="outline" size="sm" onClick={() => navigate(`/tickets/${ticket.id}`)} className="h-8 text-xs shrink-0">
                            Ver detalles
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VISTA ADMIN/TECH: KPIs y Panel Operativo */}
          {(user?.role === 'admin' || user?.role === 'tech') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <KPICard 
                title="Tickets Abiertos" 
                value={metrics?.tickets?.open || "0"} 
                subtitle="En operación activa"
                icon={Ticket}
                colorClass="text-primary"
                isLoading={isLoadingMetrics}
              />
              <KPICard 
                title="Incumplimientos SLA" 
                value={metrics?.sla?.total_breaches || "0"} 
                subtitle="Acumulado global"
                icon={AlertTriangle}
                colorClass={metrics?.sla?.total_breaches > 0 ? 'text-danger' : 'text-muted'}
                isLoading={isLoadingMetrics}
              />
              <KPICard 
                title="Cumplimiento SLA" 
                value={`${metrics?.sla?.resolution_compliance_pct || "100"}%`} 
                subtitle="Tasa de resolución a tiempo"
                icon={ShieldCheck}
                colorClass="text-success"
                isLoading={isLoadingMetrics}
              />
              <KPICard 
                title="Tiempo Medio (MTTA)" 
                value={`${metrics?.sla?.mtta_mins || "0"}m`} 
                subtitle="Promedio primera respuesta"
                icon={Clock}
                colorClass="text-info"
                isLoading={isLoadingMetrics}
              />
            </div>
          )}

          {/* PANEL ADMIN: Acceso */}
          {user?.role === 'admin' && (
            <div className="p-6 sm:p-8 bg-surface border border-border rounded-2xl shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-primary/10 rounded-lg text-primary">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">Control de Accesos</h3>
                  <p className="text-sm text-muted">Genera tokens de invitación para nuevos usuarios.</p>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-4 items-end bg-background p-4 rounded-xl border border-border">
                <div className="w-full sm:w-1/2">
                  <label className="block text-xs font-semibold text-muted mb-2 uppercase tracking-wider">
                    Rol del nuevo usuario
                  </label>
                  <select 
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full bg-surface border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:ring-2 focus:ring-primary/50 outline-none transition-all"
                  >
                    <option value="client">Usuario Normal (Cliente)</option>
                    <option value="tech">Técnico de Soporte</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
                
                <Button onClick={handleGenerateCode} className="w-full sm:w-auto px-6 py-2.5">
                  Generar Token
                </Button>
              </div>

              {generatedCode && (
                <div className="mt-6 p-6 bg-success/10 rounded-xl border border-success/20 flex flex-col items-center justify-center animate-in slide-in-from-bottom-4 duration-300">
                  <p className="text-xs text-success uppercase tracking-widest font-semibold mb-2">Token Generado</p>
                  <code className="text-3xl sm:text-4xl font-mono font-bold text-success select-all">
                    {generatedCode}
                  </code>
                </div>
              )}
              {adminError && <p className="mt-4 text-sm text-danger flex items-center gap-2"><AlertTriangle className="w-4 h-4"/>{adminError}</p>}
            </div>
          )}
        </div>

        {/* COLUMNA DERECHA */}
        <div className="space-y-8">
          
          {/* QUICK ACTIONS */}
          <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-foreground mb-4 uppercase tracking-wider">Acciones Rápidas</h3>
            <div className="space-y-3">
              <QuickActionCard 
                title="Ver mis tickets" 
                description="Revisa el estado de tus solicitudes"
                icon={Ticket}
                onClick={() => navigate('/tickets')}
              />
              {(user?.role === 'admin' || user?.role === 'tech') && (
                <QuickActionCard 
                  title="Métricas SLA" 
                  description="Análisis profundo de rendimiento"
                  icon={Activity}
                  onClick={() => navigate('/analytics')}
                />
              )}
              <QuickActionCard 
                title="Configuración" 
                description="Preferencias y perfil"
                icon={Settings}
                onClick={() => navigate('/settings')}
              />
            </div>
          </div>

          {/* ACTIVIDAD RECIENTE (TIMELINE CONECTADO A ZUSTAND) */}
          <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider">Última Actividad</h3>
              <button onClick={() => navigate('/tickets')} className="text-xs font-medium text-primary hover:text-primary/80 flex items-center gap-1 transition-colors">
                Ver todo <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            <div className="relative pl-3 space-y-6 before:absolute before:inset-y-0 before:left-[11px] before:w-px before:bg-border">
              {recentActivities.length > 0 ? (
                recentActivities.map((activity) => {
                  const Icon = activity.icon;
                  return (
                    <div key={activity.id} className="relative pl-6 animate-in slide-in-from-left-2 duration-300">
                      <div className="absolute left-[-5px] top-1 bg-background ring-4 ring-background rounded-full">
                        <div className={`p-1 rounded-full bg-surface border border-border ${activity.color}`}>
                          <Icon className="w-3 h-3" />
                        </div>
                      </div>
                      <p className="text-sm text-foreground font-medium leading-snug pr-2">{activity.text}</p>
                      <p className="text-xs text-muted mt-1">{activity.time}</p>
                    </div>
                  );
                })
              ) : (
                <div className="pl-6 text-sm text-muted py-4 flex items-center gap-2">
                  <Activity className="w-4 h-4 opacity-50" />
                  No hay actividad reciente.
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}