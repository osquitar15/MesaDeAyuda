import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Bell, Check, CheckCheck, AlertCircle, Info, 
  CheckCircle2, AlertTriangle, Clock, Ticket 
} from 'lucide-react';
import { useNotificationStore } from '../store/useNotificationStore';

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // 🔌 Conexión con Zustand
  const { 
    notifications, 
    unreadCount, 
    loading, 
    markAsRead, 
    markAllAsRead 
  } = useNotificationStore();

  // 🛡️ Cerrar al hacer click afuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 🕰️ Helper: Timestamps Humanos (Ej: "hace 5 min")
  const timeAgo = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);
    
    if (seconds < 60) return 'hace un momento';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `hace ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `hace ${days} d`;
    
    return date.toLocaleDateString();
  };

  // 🎨 Helper: Renderizado dinámico de Iconos por Severidad
  const getIcon = (severity) => {
    switch (severity) {
      case 'critical': return <AlertCircle className="w-5 h-5 text-red-500" />;
      case 'warning': return <AlertTriangle className="w-5 h-5 text-amber-500" />;
      case 'success': return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'info': default: return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  // 🖱️ Action: Click en la notificación (Navegar y Marcar como leída)
  const handleNotificationClick = (notification) => {
    if (!notification.is_read) {
      markAsRead(notification.id);
    }
    setIsOpen(false); // Cerramos dropdown
    
    // Si tiene ticket relacionado, navegamos
    if (notification.ticket_id) {
      // ⚠️ Ajusta esta ruta si tu URL de tickets es diferente
      navigate(`/tickets/${notification.ticket_id}`);
    }
  };

  // 🖱️ Action: Solo marcar leída (sin navegar)
  const handleMarkAsReadClick = (e, id) => {
    e.stopPropagation(); // Evita que se dispare handleNotificationClick
    markAsRead(id);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* 🔔 BOTÓN BELL */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-md hover:bg-muted/20 text-muted hover:text-foreground transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary/50"
      >
        <Bell className={`w-5 h-5 ${unreadCount > 0 ? 'text-primary' : ''}`} />
        
        {/* Badge Unread (Solo se muestra si > 0) */}
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full animate-pulse ring-2 ring-background"></span>
        )}
      </button>

      {/* 📄 DROPDOWN PANEL */}
      {isOpen && (
        <div 
          className="absolute right-0 mt-3 w-[340px] sm:w-[400px] bg-surface/95 backdrop-blur-xl border border-border rounded-xl shadow-2xl z-50 overflow-hidden origin-top-right animate-in fade-in slide-in-from-top-2 duration-200"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/5">
            <h3 className="font-semibold text-sm text-foreground">Notificaciones</h3>
            {unreadCount > 0 && (
              <button 
                onClick={() => markAllAsRead()}
                className="text-xs font-medium text-primary hover:text-primary/80 transition-colors flex items-center gap-1"
              >
                <CheckCheck className="w-3 h-3" /> Marcar leídas
              </button>
            )}
          </div>

          {/* Listado */}
          <div className="max-h-[400px] overflow-y-auto scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
            {loading && notifications.length === 0 ? (
              // 💀 Skeleton Loader
              <div className="p-4 space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex gap-3 animate-pulse">
                    <div className="w-8 h-8 rounded-full bg-border/50"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-border/50 rounded w-3/4"></div>
                      <div className="h-3 bg-border/50 rounded w-1/2"></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              // 📭 Empty State
              <div className="flex flex-col items-center justify-center py-10 text-center px-4">
                <div className="w-12 h-12 rounded-full bg-muted/10 flex items-center justify-center mb-3">
                  <Check className="w-6 h-6 text-muted" />
                </div>
                <p className="text-sm font-medium text-foreground">Todo al día</p>
                <p className="text-xs text-muted mt-1">No tienes notificaciones pendientes.</p>
              </div>
            ) : (
              // ✅ Lista de Notificaciones
              <div className="flex flex-col">
                {notifications.map((notif) => (
                  <div 
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`group relative flex gap-3 p-4 cursor-pointer border-b border-border/40 last:border-0 transition-colors
                      ${!notif.is_read ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/10'}`}
                  >
                    {/* Indicador Unread (Punto Azul Lateral) */}
                    {!notif.is_read && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary rounded-r-md"></div>
                    )}

                    {/* Icono Severity */}
                    <div className="flex-shrink-0 mt-0.5">
                      {getIcon(notif.severity)}
                    </div>

                    {/* Contenido */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm mb-0.5 truncate ${!notif.is_read ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'}`}>
                        {notif.title}
                      </p>
                      <p className="text-xs text-muted leading-relaxed line-clamp-2">
                        {notif.message}
                      </p>
                      
                      {/* Meta info inferior */}
                      <div className="flex items-center gap-3 mt-2 text-[10px] font-medium text-muted/70">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {timeAgo(notif.created_at)}
                        </span>
                        {notif.ticket_id && (
                          <span className="flex items-center gap-1 text-primary/70">
                            <Ticket className="w-3 h-3" /> TKT-{notif.ticket_id}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Acción Hover: Marcar como Leída (Solo si no está leída) */}
                    {!notif.is_read && (
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute right-4 top-4">
                        <button 
                          onClick={(e) => handleMarkAsReadClick(e, notif.id)}
                          className="p-1.5 bg-background border border-border rounded-md hover:bg-muted shadow-sm text-muted hover:text-foreground"
                          title="Marcar como leída"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}