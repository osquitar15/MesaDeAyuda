import { useState, useEffect, useContext, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext'; 
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge'; 
import api from '../services/api';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, User, Wrench, Paperclip, MessageSquare, 
  Target, Clock, AlertCircle, FileText, Activity, Eye, Loader2
} from 'lucide-react';

const TicketSkeleton = () => (
  <div className="w-full flex flex-col lg:flex-row gap-6 animate-pulse">
    <div className="w-full lg:w-2/3 h-[600px] bg-surface rounded-xl border border-border"></div>
    <div className="w-full lg:w-1/3 h-[400px] bg-surface rounded-xl border border-border"></div>
  </div>
);

const formatDate = (dateString) => {
  if (!dateString) return null;
  const d = new Date(dateString);
  return {
    date: d.toLocaleDateString(),
    time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
};

export default function TicketDetail() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const { socket, isConnected } = useSocket(); 
  const navigate = useNavigate();  
  
  const [ticket, setTicket] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);  
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);  
  const [newStatus, setNewStatus] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [newSystemPriority, setNewSystemPriority] = useState('');
  const [justification, setJustification] = useState('');
  const [isUpdatingPriority, setIsUpdatingPriority] = useState(false);

  // 🚀 HARDENING: Estados de Presencia Realtime
  const [activeViewers, setActiveViewers] = useState([]);
  const [activeTypers, setActiveTypers] = useState([]);
  const typingTimeoutRef = useRef(null);

  // Helper para nombre seguro
  // Helper para nombre seguro (CORREGIDO)
  const getSafeUserName = () => {
      if (user?.username) return user.username; // 🛡️ FIX: Propiedad correcta
      if (user?.name) return user.name; // Fallback por si acaso
      if (user?.role === 'client') return 'Cliente';
      if (user?.role === 'admin' || user?.role === 'tech') return 'Soporte';
      return 'Usuario';
  };

  const getSecureFileUrl = (urlPath) => {
    const token = localStorage.getItem('token');
    return `http://127.0.0.1:5000${urlPath}?jwt=${token}`;
  };

  // 🚀 HARDENING: Manejador de Debouncing para el indicador de escritura
  const handleTyping = () => {
    if (!socket || !isConnected) return;
    
    // 🛠️ FIX: Forzamos el ID a Número para que Python y React coincidan en la misma sala
    socket.volatile.emit('typing_start', { 
        ticket_id: Number(id), 
        user_name: getSafeUserName() 
    });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    
    typingTimeoutRef.current = setTimeout(() => {
        socket.volatile.emit('typing_stop', { ticket_id: Number(id) });
    }, 2000);
  };

  const handlePriorityChange = async () => {
    setIsUpdatingPriority(true);
    try {
      const res = await api.put(`/tickets/${id}/priority`, { 
        system_priority: newSystemPriority,
        justification: justification || 'Cambio de prioridad desde consola de soporte'
      });
      setTicket(res.data.ticket);
      toast.success("Prioridad técnica y SLA actualizados");
    } catch (error) {
      toast.error(error.response?.data?.error || "Error al actualizar prioridad");
    } finally {
      setIsUpdatingPriority(false);
    }
  };

  const handleAddComment = async (e) => {
    if (e) e.preventDefault();
    if (!newComment.trim()) return;

    setIsSubmittingComment(true);
    
    // Limpiamos el typing inmediatamente al enviar
    if (socket && isConnected) {
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        socket.volatile.emit('typing_stop', { ticket_id: Number(id) });
    }

    try {
      // 1. Enviamos el comentario al backend
      await api.post(`/tickets/${id}/comments`, { text: newComment });
      
      // 2. Limpiamos la caja de texto al instante para dar sensación de rapidez
      setNewComment('');
      
      // 3. 🛠️ FIX DEFINITIVO: Traemos el ticket y los comentarios frescos en paralelo
      const [ticketUpdate, commentsUpdate] = await Promise.all([
        api.get(`/tickets/${id}`),
        api.get(`/tickets/${id}/comments`)
      ]);
      
      // 4. Actualizamos el estado con los datos reales y completos de la BD
      setTicket(ticketUpdate.data.ticket);
      setNewStatus(ticketUpdate.data.ticket.status);
      setComments(commentsUpdate.data.comments);
      
    } catch (error) {
      toast.error("Error al enviar el comentario");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    const MAX_SIZE_MB = 5;
    if (selectedFile.size > MAX_SIZE_MB * 1024 * 1024) {
        toast.error(`El archivo supera el límite permitido de ${MAX_SIZE_MB}MB.`);
        return; 
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await api.post(`/tickets/${id}/attachments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const currentAttachments = ticket.attachments || [];
      setTicket({ ...ticket, attachments: [...currentAttachments, res.data.attachment] });
      setSelectedFile(null);
      toast.success("Archivo adjuntado correctamente");
    } catch (error) {
      toast.error(error.response?.data?.error || "Error al subir el archivo");
    } finally {
      setIsUploading(false);
    }
  };

  const handleStatusChange = async () => {
    try {
      await api.put(`/tickets/${id}/status`, { status: newStatus });
      const ticketUpdate = await api.get(`/tickets/${id}`);
      setTicket(ticketUpdate.data.ticket);
      toast.success("Estado actualizado correctamente");
    } catch (error) {
      toast.error(error.response?.data?.error || "Error al actualizar estado");
    }
  };

  const handleStatusSubmitRequest = () => {
    if (newStatus === 'resuelto' || newStatus === 'cerrado') {
      setShowConfirmModal(true);
    } else {
      handleStatusChange();
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [ticketRes, commentsRes] = await Promise.all([
          api.get(`/tickets/${id}`),
          api.get(`/tickets/${id}/comments`)
        ]);
        
        setTicket(ticketRes.data.ticket);        
        setNewStatus(ticketRes.data.ticket.status); 
        setNewSystemPriority(ticketRes.data.ticket.system_priority);
        setComments(commentsRes.data.comments);
      } catch (error) {
        setErrorMsg("Error al cargar el ticket o no tienes permisos.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [id]);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // 🚀 GESTIÓN DEL WEBSOCKET & PRESENCE SYSTEM BLINDADO
  useEffect(() => {
    if (socket && isConnected) {
      // 🛠️ FIX: Convertimos el ID de la URL (String) a Número para las salas
      const ticketIdNum = Number(id);
      const myName = getSafeUserName();

      // 1. Unirse al canal principal del ticket
      socket.emit('join_ticket', { ticket_id: ticketIdNum });
      
      // 2. Unirse al módulo de presencia indicando quién soy
      socket.emit('join_ticket_presence', { 
          ticket_id: ticketIdNum, 
          user_name: myName 
      });

      const refreshCommentsList = async () => {
        try {
          const res = await api.get(`/tickets/${id}/comments`);
          setComments(res.data.comments);
        } catch (error) {
          console.error("Error refrescando comentarios", error);
        }
      };

      // 📡 ATRAMPAMIENTOS UNIVERSALES
      socket.on('new_comment', refreshCommentsList);
      socket.on('ticket_comment', refreshCommentsList);
      socket.on('refresh_comments', refreshCommentsList);
      
      socket.on('ticket_updated', (updateData) => {
        if (updateData?.action === 'refresh_comments') {
          refreshCommentsList();
        } else if (updateData) {
          setTicket(updateData);
          setNewStatus(updateData.status);
          if (updateData.tech_id && updateData.tech_id !== user?.id) {
             toast('El ticket ha sido modificado', { icon: '🔄' });
          }
        }
      });

      // 📡 Listeners de Presencia Realtime
      socket.on('presence_sync', (data) => {
          const otherViewers = (data.viewers || []).filter(name => name !== myName);
          setActiveViewers(otherViewers);
      });

      socket.on('typing_sync', (data) => {
          const otherTypers = (data.typers || []).filter(name => name !== myName);
          setActiveTypers(otherTypers);
      });

      return () => {
        // Limpieza total al salir
        socket.off('new_comment');
        socket.off('ticket_comment');
        socket.off('refresh_comments');
        socket.off('ticket_updated');
        socket.off('presence_sync');
        socket.off('typing_sync');
        
        socket.emit('leave_ticket_presence', { ticket_id: ticketIdNum });
        socket.emit('leave_ticket', { ticket_id: ticketIdNum });
        
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      };
    }
  }, [socket, isConnected, id, user]); 

  if (isLoading) return <TicketSkeleton />;
  if (errorMsg) return <div className="text-center mt-20 text-sla-danger font-bold bg-sla-danger-bg p-4 rounded-lg">{errorMsg}</div>;
  if (!ticket) return null;

  const getSlaTheme = (status) => {
    const themes = {
      en_tiempo: { 
        border: 'border-success/30 dark:border-success/50', 
        bg: 'bg-success-bg dark:bg-success/10', 
        text: 'text-success', 
        label: 'EN TIEMPO' 
      },
      por_vencer: { 
        border: 'border-warning/30 dark:border-warning/50', 
        bg: 'bg-warning-bg dark:bg-warning/10', 
        text: 'text-warning', 
        label: 'POR VENCER' 
      },
      vencido: { 
        border: 'border-danger/40 dark:border-danger ring-1 ring-danger/30', 
        bg: 'bg-danger-bg dark:bg-danger/20 animate-pulse', 
        text: 'text-danger', 
        label: 'VENCIDO' 
      },
      completado_a_tiempo: { 
        border: 'border-info/30 dark:border-info/50', 
        bg: 'bg-info-bg dark:bg-info/10', 
        text: 'text-info', 
        label: 'CUMPLIDO A TIEMPO' 
      },
      completado_vencido: { 
        border: 'border-border', 
        bg: 'bg-background', 
        text: 'text-muted', 
        label: 'CUMPLIDO TARDE' 
      },
      sin_sla: { 
        border: 'border-border', 
        bg: 'bg-background', 
        text: 'text-muted', 
        label: 'SIN POLÍTICA SLA' 
      }
    };
    return themes[status] || themes.sin_sla;
  };

  const frTheme = getSlaTheme(ticket.sla_first_response_status);
  const resTheme = getSlaTheme(ticket.sla_resolution_status);
  const frDue = formatDate(ticket.first_response_due_at);
  const resDue = formatDate(ticket.resolution_due_at);
  const frDone = formatDate(ticket.first_response_at);
  const resDone = formatDate(ticket.resolved_at);

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <Link to="/tickets" className="flex items-center text-sm font-medium text-muted hover:text-foreground transition-colors group">
          <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
          Volver a Tickets
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface rounded-xl border border-border shadow-enterprise p-6">
            <div className="flex justify-between items-start mb-4 gap-4">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground leading-tight">
                {ticket.title}
              </h1>
              <StatusBadge status={ticket.status} />
            </div>
            <div className="prose prose-sm dark:prose-invert max-w-none text-foreground/90 whitespace-pre-wrap bg-background/50 p-4 rounded-lg border border-border/50">
              {ticket.description}
            </div>
          </div>

          <div className="bg-surface rounded-xl border border-border shadow-enterprise p-6">
            <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
              <Paperclip className="w-4 h-4 text-primary" /> Archivos Adjuntos
            </h3>
            
            {ticket.attachments && ticket.attachments.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-5">
                {ticket.attachments.map((file) => (
                  <a 
                    key={file.id} 
                    href={getSecureFileUrl(file.url)} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="flex flex-col items-center p-3 bg-background border border-border rounded-lg hover:border-primary/50 transition-enterprise group"
                  >
                    {file.mimetype.includes('image') ? (
                      <img src={getSecureFileUrl(file.url)} alt={file.filename} className="w-full h-24 object-cover rounded mb-2" />
                    ) : (
                      <div className="w-full h-24 bg-surface rounded mb-2 flex items-center justify-center text-muted group-hover:text-primary transition-colors">
                        <FileText className="w-8 h-8" />
                      </div>
                    )}
                    <span className="text-xs font-medium text-foreground truncate w-full text-center" title={file.filename}>{file.filename}</span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted mb-5 bg-background p-4 rounded-lg border border-dashed border-border text-center">No hay archivos adjuntos en este ticket.</p>
            )}

            <form onSubmit={handleFileUpload} className="flex flex-col sm:flex-row items-center gap-3">
              <input type="file" id="ticket-file-upload" className="hidden" onChange={(e) => { if (e.target.files?.length) setSelectedFile(e.target.files[0]); }} />
              <label htmlFor="ticket-file-upload" className="w-full sm:w-auto flex-1 cursor-pointer flex items-center justify-center sm:justify-start px-4 py-2 bg-background border border-border rounded-md text-sm font-medium text-foreground hover:bg-surface transition-enterprise">
                <span className="truncate max-w-[200px] sm:max-w-xs">{selectedFile ? selectedFile.name : 'Seleccionar archivo...'}</span>
              </label>
              {selectedFile && (
                <button type="button" onClick={() => setSelectedFile(null)} className="p-2 text-muted hover:text-sla-danger transition-colors">✕</button>
              )}
              <Button type="submit" isLoading={isUploading} disabled={!selectedFile} className="w-full sm:w-auto shrink-0 py-2">Adjuntar</Button>
            </form>
          </div>

          <div className="bg-surface rounded-xl border border-border shadow-enterprise p-6">
            <div className="flex justify-between items-end mb-6 border-b border-border pb-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-primary" /> Historial de Conversación
                </h3>
                
                <div className="flex items-center gap-2 min-h-[24px]">
                    {activeViewers.length > 0 && (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-muted bg-background px-2 py-1 rounded-full border border-border animate-in fade-in slide-in-from-right-4">
                            <Eye className="w-3.5 h-3.5 text-primary" />
                            <span>
                                {activeViewers.join(', ')} {activeViewers.length === 1 ? 'está' : 'están'} viendo
                            </span>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex flex-col space-y-6 mb-6 max-h-[500px] overflow-y-auto pr-2 flex-col-reverse relative">
              {comments.length === 0 ? (
                <div className="text-center py-10 bg-background border border-dashed border-border rounded-lg">
                  <p className="text-sm text-muted">No hay mensajes aún. ¡Escribe el primero!</p>
                </div>
              ) : (
                comments.slice().reverse().map((comment) => {
                  const isClient = comment.author_role === 'client';
                  const safeName = comment.author_name || 'Usuario';
                  const safeKey = comment.id || `comment_${Math.random()}`;

                  return (
                    <div key={safeKey} className={`flex w-full gap-3 ${isClient ? 'justify-start' : 'justify-end'}`}>
                      {isClient && (
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-6">
                          {safeName.substring(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className={`max-w-[85%] sm:max-w-[75%] flex flex-col ${isClient ? 'items-start' : 'items-end'}`}>
                        <div className="flex items-baseline gap-2 mb-1 px-1">
                          <span className="font-medium text-xs text-foreground">{safeName}</span>
                          {!isClient && <span className="text-[9px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">Soporte</span>}
                          <span className="text-[10px] text-muted">
                            {comment.created_at ? new Date(comment.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Ahora'}
                          </span>
                        </div>
                        <div className={`p-3.5 shadow-sm text-sm whitespace-pre-wrap leading-relaxed ${isClient ? 'bg-background border border-border rounded-2xl rounded-tl-none text-foreground' : 'bg-primary/5 border border-primary/20 rounded-2xl rounded-tr-none text-foreground'}`}>
                          {comment.text}
                        </div>
                      </div>
                      {!isClient && (
                        <div className="w-8 h-8 rounded-full bg-foreground text-background flex items-center justify-center text-xs font-bold shrink-0 mt-6">
                          {safeName.substring(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            
            {/* 🚀 UI DE PRESENCIA: TYPING */}
            <div className="h-6 mb-2 flex items-center">
                {activeTypers.length > 0 && (
                    <div className="flex items-center gap-2 text-xs font-medium text-primary bg-primary/10 px-3 py-1 rounded-full animate-in slide-in-from-bottom-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{activeTypers.join(', ')} {activeTypers.length === 1 ? 'está' : 'están'} escribiendo...</span>
                    </div>
                )}
            </div>

            <form onSubmit={handleAddComment} className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-border relative">
              <textarea 
                placeholder="Escribe una respuesta... (Enter para enviar)" 
                value={newComment} 
                onChange={(e) => {
                    setNewComment(e.target.value);
                    handleTyping(); 
                }} 
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddComment(e); } }}
                className="flex-1 px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none min-h-[50px] max-h-[150px] transition-enterprise" rows="2"
              />
              <Button type="submit" isLoading={isSubmittingComment} disabled={!newComment.trim()} className="self-end px-6 py-3 h-[50px]">Enviar</Button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-1 space-y-6 sticky top-6">
          <div className="bg-surface rounded-xl border border-border shadow-enterprise p-5">
            <h3 className="text-xs font-bold text-muted uppercase tracking-wider mb-4 border-b border-border pb-2">Información del Ticket</h3>
            <div className="space-y-4 text-sm">
              <div className="flex flex-col gap-1">
                <span className="text-muted flex items-center gap-1.5"><Target className="w-3.5 h-3.5"/> Ticket ID</span>
                <span className="font-semibold text-foreground font-mono">#{ticket.id}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted flex items-center gap-1.5"><User className="w-3.5 h-3.5"/> Cliente</span>
                <span className="font-semibold text-foreground">{ticket.client_name}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted flex items-center gap-1.5"><Wrench className="w-3.5 h-3.5"/> Asignado a</span>
                <span className={`font-semibold ${ticket.tech_id ? 'text-primary' : 'text-muted italic'}`}>{ticket.tech_name || 'Sin asignar'}</span>
              </div>
              <div className="flex flex-col gap-1 pt-2 border-t border-border/50">
                <span className="text-muted flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5"/> {user?.role === 'client' ? 'Tu Prioridad' : 'Prioridad Técnica'}</span>
                <span className="font-bold text-foreground uppercase">{user?.role === 'client' ? ticket.client_severity : ticket.system_priority}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className={`p-4 rounded-xl border ${frTheme.border} ${frTheme.bg} shadow-sm`}>
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5"><Clock className="w-3.5 h-3.5"/> 1ra Respuesta</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded bg-background border ${frTheme.border} ${frTheme.text}`}>{frTheme.label}</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center"><span className="text-muted">Vence:</span><span className="font-semibold text-foreground">{frDue ? `${frDue.date} ${frDue.time}` : 'N/A'}</span></div>
                <div className="flex justify-between items-center"><span className="text-muted">Ejecutado:</span><span className={`font-semibold ${frDone ? frTheme.text : 'text-muted italic'}`}>{frDone ? `${frDone.date} ${frDone.time}` : 'Pendiente'}</span></div>
              </div>
            </div>

            <div className={`p-4 rounded-xl border ${resTheme.border} ${resTheme.bg} shadow-sm`}>
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Resolución</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded bg-background border ${resTheme.border} ${resTheme.text}`}>{resTheme.label}</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center"><span className="text-muted">Vence:</span><span className="font-semibold text-foreground">{resDue ? `${resDue.date} ${resDue.time}` : 'N/A'}</span></div>
                <div className="flex justify-between items-center"><span className="text-muted">Ejecutado:</span><span className={`font-semibold ${resDone ? resTheme.text : 'text-muted italic'}`}>{resDone ? `${resDone.date} ${resDone.time}` : 'Pendiente'}</span></div>
              </div>
            </div>
          </div>

          {(user?.role === 'admin' || user?.role === 'tech') && (
            <div className="bg-surface rounded-xl border border-border shadow-enterprise p-5 space-y-6">
              <div>
                <h3 className="text-xs font-bold text-muted uppercase tracking-wider mb-3 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Workflow / Estado</h3>
                <div className="flex flex-col gap-3">
                  <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="w-full px-3 py-2 rounded-md border border-border bg-background text-foreground text-sm focus:ring-2 focus:ring-primary/50 transition-enterprise">
                    <option value="abierto">Abierto</option>
                    <option value="asignado">Asignado</option>
                    <option value="en_progreso">En Progreso</option>
                    <option value="en_espera_cliente">En Espera (Cliente)</option>
                    <option value="en_espera_tercero">En Espera (Tercero)</option>
                    <option value="escalado">Escalado</option>
                    <option value="resuelto">Resuelto</option>
                    <option value="cerrado">Cerrado</option>
                    <option value="reabierto">Reabierto</option>
                  </select>
                  <Button onClick={handleStatusSubmitRequest} disabled={newStatus === ticket.status} className="w-full text-sm">Actualizar Estado</Button>
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <h3 className="text-xs font-bold text-muted uppercase tracking-wider mb-3 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5"/> Recálculo SLA</h3>
                <div className="flex flex-col gap-3">
                  <select value={newSystemPriority} onChange={(e) => setNewSystemPriority(e.target.value)} className="w-full px-3 py-2 rounded-md border border-border bg-background text-foreground text-sm focus:ring-2 focus:ring-primary/50 transition-enterprise">
                    <option value="baja">Baja (SLA Estándar)</option>
                    <option value="media">Media (SLA Operativo)</option>
                    <option value="alta">Alta (SLA Prioritario)</option>
                    <option value="urgente">Urgente (Crisis/Critical)</option>
                  </select>
                  <Button variant="secondary" onClick={handlePriorityChange} disabled={newSystemPriority === ticket.system_priority || isUpdatingPriority} className="w-full text-sm border-border bg-background hover:bg-surface">
                    {isUpdatingPriority ? 'Recalculando...' : 'Aplicar Recalculo'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm transition-opacity">
          <div className="bg-surface border border-border rounded-xl p-6 w-full max-w-sm shadow-enterprise-floating transform transition-all animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-center text-foreground mb-2">¿Confirmar acción?</h3>
            <p className="text-sm text-center text-muted mb-6">
              Estás a punto de cambiar el estado a <strong className="uppercase text-foreground">{newStatus}</strong>. Esto registrará la fecha de resolución del SLA.
            </p>
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => setShowConfirmModal(false)} className="w-full bg-background border border-border hover:bg-surface text-foreground">
                Cancelar
              </Button>
              <Button type="button" onClick={() => { setShowConfirmModal(false); handleStatusChange(); }} className="w-full bg-sla-danger text-white hover:bg-sla-danger/90 border-transparent">
                Confirmar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}