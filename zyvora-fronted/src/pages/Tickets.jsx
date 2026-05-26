import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import api from '../services/api.js';
import { 
  Clock, 
  AlertTriangle, 
  AlertCircle, 
  CheckCircle, 
  XCircle, 
  User as UserIcon, 
  Wrench, 
  Flame,
  Search
} from 'lucide-react';

// ==========================================
// 🎨 FUNCIONES AUXILIARES PARA UI DE SLA (EFECTO NEÓN ENTERPRISE)
// ==========================================
const getSlaBadgeStyle = (status) => {
  switch(status) {
    case 'en_tiempo': return 'bg-success-bg text-success border-success/30 dark:border-success/50 dark:bg-success/10';
    case 'por_vencer': return 'bg-warning-bg text-warning border-warning/30 dark:border-warning/50 dark:bg-warning/10';
    case 'vencido': return 'bg-danger-bg text-danger border-danger/40 dark:border-danger dark:bg-danger/20 animate-pulse ring-1 ring-danger/50 dark:shadow-sm';
    case 'completado':
    case 'completado_a_tiempo': return 'bg-info-bg text-info border-info/30 dark:border-info/50 dark:bg-info/10';
    case 'completado_vencido': return 'bg-surface text-muted border-border';
    default: return 'bg-surface text-muted border-border';
  }
};

const getSlaLabel = (status) => {
  switch(status) {
    case 'en_tiempo': return <><Clock className="w-3 h-3 mr-1" /> En Tiempo</>;
    case 'por_vencer': return <><AlertTriangle className="w-3 h-3 mr-1" /> Por Vencer</>;
    case 'vencido': return <><AlertCircle className="w-3 h-3 mr-1" /> Vencido</>;
    case 'completado':
    case 'completado_a_tiempo': return <><CheckCircle className="w-3 h-3 mr-1" /> Cumplido</>;
    case 'completado_vencido': return <><XCircle className="w-3 h-3 mr-1" /> Vencido (Cerrado)</>;
    default: return 'Sin SLA';
  }
};

export default function Tickets() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [isLoadingTickets, setIsLoadingTickets] = useState(true);

  useEffect(() => {
    const fetchTickets = async () => {
      try {
        const response = await api.get('/tickets');
        setTickets(response.data.tickets);
      } catch (error) {
        console.error("Error al cargar los tickets", error);
      } finally {
        setIsLoadingTickets(false);
      }
    };

    if (user) {
      fetchTickets();
    }
  }, [user]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* Encabezado Enterprise y Barra de Herramientas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface p-6 rounded-xl border border-border shadow-sm">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Mesa de Servicio</h2>
          <p className="text-sm text-muted mt-1">Gestiona y prioriza todas las incidencias operativas.</p>
        </div>
        
        <div className="flex items-center gap-3">
          {/* 🚀 BOTÓN DE FILTRO ELIMINADO PARA EVITAR UI MUERTA */}
          
          <Link to="/tickets/new">
            <button className="bg-primary text-primary-foreground px-4 py-2.5 rounded-md text-sm font-medium hover:bg-primary/90 transition-enterprise shadow-sm">
              + Nuevo Ticket
            </button>
          </Link>
        </div>
      </div>

      {/* Lista de Tickets */}
      <div className="space-y-4">
          {isLoadingTickets ? (
            <div className="text-center py-12 bg-surface rounded-xl border border-dashed border-border">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-muted font-medium">Cargando mesa de trabajo...</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="text-center py-16 bg-surface rounded-xl border border-dashed border-border">
              <p className="text-muted font-medium mb-2">Bandeja limpia.</p>
              <p className="text-sm text-muted/70">No hay incidencias en este momento.</p>
            </div>
          ) : (
            tickets.map((ticket) => (
              <Link to={`/tickets/${ticket.id}`} key={ticket.id} className="block group">
                <div className="bg-surface p-6 rounded-xl border border-border shadow-sm group-hover:shadow-md group-hover:border-primary/40 transition-enterprise relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary/20 group-hover:bg-primary transition-colors"></div>
                  <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                    <div className="flex-1 pl-2">
                      <h4 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                        {ticket.title}
                      </h4>
                      <p className="text-sm text-muted mt-1.5 line-clamp-2 leading-relaxed">
                        {ticket.description}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
                        <span className="flex items-center text-muted bg-background px-2.5 py-1.5 rounded-md border border-border">
                          <UserIcon className="w-3.5 h-3.5 mr-1.5 text-muted" />
                          Cliente: <span className="font-semibold text-foreground ml-1">{ticket.client_name}</span>
                        </span>
                        <span className={`flex items-center px-2.5 py-1.5 rounded-md border ${ticket.tech_id ? 'text-primary bg-primary/5 border-primary/20' : 'text-muted bg-background border-border'}`}>
                          <Wrench className={`w-3.5 h-3.5 mr-1.5 ${ticket.tech_id ? 'text-primary' : 'text-muted'}`} />
                          Técnico: <span className={`font-semibold ml-1 ${ticket.tech_id ? 'text-primary' : 'text-foreground'}`}>{ticket.tech_name}</span>
                        </span>
                        <span className="flex items-center text-muted bg-background px-2.5 py-1.5 rounded-md border border-border">
                          <Flame className="w-3.5 h-3.5 mr-1.5 text-orange-500" />
                          Prioridad: <span className="font-semibold text-foreground ml-1 uppercase">{user?.role === 'client' ? ticket.client_severity : ticket.system_priority}</span>
                        </span>
                        <span className="text-muted font-medium ml-auto flex items-center">
                          <Clock className="w-3 h-3 mr-1.5" />
                          {new Date(ticket.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    
                    <div className="shrink-0 flex flex-row md:flex-col items-center md:items-end gap-2.5 w-full md:w-auto mt-4 md:mt-0">
                      <StatusBadge status={ticket.status} />
                      <div className={`flex items-center text-[11px] font-bold px-2.5 py-1 rounded border uppercase tracking-wider ${getSlaBadgeStyle(ticket.sla_resolution_status)}`}>
                        {getSlaLabel(ticket.sla_resolution_status)}
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}
      </div>
    </div>
  );
}