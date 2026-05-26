import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import api from '../services/api';
import { 
  ArrowLeft, 
  Info, 
  CheckCircle2, 
  AlertTriangle, 
  Flame, 
  UploadCloud, 
  X, 
  FileText,
  AlertCircle
} from 'lucide-react';

// 🚀 OPCIONES DE SEVERIDAD ENTERPRISE (Tokens visuales acoplados al SLA)
const SEVERITY_OPTIONS = [
  { value: 'baja', label: 'Baja', icon: Info, iconColor: 'text-sla-info', desc: 'Consulta general, solicitud de acceso o duda.' },
  { value: 'media', label: 'Media', icon: CheckCircle2, iconColor: 'text-sla-success', desc: 'Problema menor. Puedo seguir trabajando.' },
  { value: 'alta', label: 'Alta', icon: AlertTriangle, iconColor: 'text-sla-warning', desc: 'Problema grave. Mi trabajo está bloqueado.' },
  { value: 'urgente', label: 'Urgente', icon: Flame, iconColor: 'text-sla-danger', desc: 'Sistema caído. Múltiples usuarios afectados.' }
];

export default function CreateTicket() {
  const navigate = useNavigate();
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [clientSeverity, setClientSeverity] = useState('media');
  
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  
  // 🟢 NUEVO: Estado para controlar el modal animado de éxito
  const [isSuccess, setIsSuccess] = useState(false);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFiles(Array.from(e.target.files));
    }
  };

  const removeFile = (indexToRemove) => {
    setSelectedFiles(files => files.filter((_, index) => index !== indexToRemove));
  };

  const onDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setSelectedFiles(Array.from(e.dataTransfer.files));
      e.dataTransfer.clearData();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);

    const MAX_SIZE_MB = 5;
    const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;
    const ALLOWED_EXTENSIONS = ['png', 'jpg', 'jpeg', 'pdf', 'doc', 'docx', 'txt', 'csv'];

    if (selectedFiles.length > 0) {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];

        if (file.size > MAX_SIZE_BYTES) {
          setErrorMsg(`El archivo "${file.name}" supera el límite de ${MAX_SIZE_MB}MB.`);
          setIsLoading(false);
          return;
        }

        const extension = file.name.split('.').pop().toLowerCase();
        if (!ALLOWED_EXTENSIONS.includes(extension)) {
          setErrorMsg(`El archivo "${file.name}" no es válido. Permitidos: ${ALLOWED_EXTENSIONS.join(', ')}.`);
          setIsLoading(false);
          return;
        }
      }
    }

    try {
      const ticketRes = await api.post('/tickets', {
        title: title,
        description: description,
        client_severity: clientSeverity 
      });

      const newTicketId = ticketRes.data.ticket.id;

      if (selectedFiles.length > 0) {
        const uploadPromises = selectedFiles.map((file) => {
          const formData = new FormData();
          formData.append('file', file);
          return api.post(`/tickets/${newTicketId}/attachments`, formData, {
             headers: { 'Content-Type': 'multipart/form-data' }
          });
        });
        await Promise.all(uploadPromises);
      }

      // 🟢 NUEVO: Activamos la animación de éxito en lugar de redirigir de inmediato
      setIsSuccess(true);
      
      // Esperamos 3 segundos para que el usuario disfrute la animación, luego redirigimos
      setTimeout(() => {
        setIsSuccess(false);
        navigate('/dashboard');
      }, 3000);
      
    } catch (error) {
      setErrorMsg(error.response?.data?.error || "Ocurrió un error al crear el ticket o subir archivos.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-6 animate-in fade-in duration-500 pb-8 relative">
      
      {/* 🟢 NUEVO: Modal de Éxito Animado (Overlay) */}
      {isSuccess && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-surface border border-border p-8 md:p-12 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col items-center max-w-sm w-full mx-4 animate-in zoom-in-75 slide-in-from-bottom-8 duration-500 ease-out">
            
            <div className="w-24 h-24 bg-sla-success/10 rounded-full flex items-center justify-center mb-6 animate-bounce shadow-[0_0_40px_rgba(34,197,94,0.3)]">
              <CheckCircle2 className="w-12 h-12 text-sla-success" strokeWidth={2.5} />
            </div>
            
            <h2 className="text-2xl font-bold text-foreground mb-2 tracking-tight text-center">¡Ticket Enviado!</h2>
            <p className="text-muted text-center text-sm leading-relaxed">
              Tu solicitud ha sido registrada exitosamente. Nuestro equipo de soporte ya fue notificado.
            </p>

            <div className="w-full h-1.5 bg-background rounded-full mt-8 overflow-hidden border border-border">
              <div className="h-full bg-sla-success animate-[shrink_3s_linear_forwards]" style={{ width: '100%' }}></div>
            </div>

          </div>
        </div>
      )}

      {/* Navegación Superior */}
      <div className="flex justify-between items-center">
        <Link to="/dashboard" className="flex items-center text-sm font-medium text-muted hover:text-foreground transition-colors group">
          <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
          Volver a Incidencias
        </Link>
      </div>

      {/* Tarjeta del Formulario Enterprise */}
      <div className="bg-surface rounded-xl shadow-enterprise border border-border p-6 sm:p-8">
        
        <div className="mb-8 border-b border-border pb-5">
          <h2 className="text-2xl font-bold text-foreground tracking-tight">Crear Nuevo Ticket</h2>
          <p className="text-muted mt-1.5 text-sm">Describe tu solicitud detalladamente para que nuestro equipo pueda asistirte lo antes posible.</p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-4 bg-sla-danger-bg border border-sla-danger/20 rounded-lg flex items-start gap-3 animate-in slide-in-from-top-2">
            <AlertCircle className="w-5 h-5 text-sla-danger shrink-0 mt-0.5" />
            <div className="text-sm font-medium text-sla-danger">{errorMsg}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* Fila 1: Título */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-foreground">Título de la Incidencia</label>
            <Input 
              type="text" 
              placeholder="Ej. Impresora bloqueada, Error al iniciar sesión..." 
              value={title}
              onChange={(e) => setTitle(e.target.value)} 
              required
              className="w-full"
            />
          </div>

          {/* Fila 2: Descripción */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-foreground">Descripción Detallada</label>
            <textarea 
              rows="5"
              placeholder="Explica qué estabas haciendo, qué error salió y los pasos para reproducirlo..."
              value={description}
              onChange={(e) => setDescription(e.target.value)} 
              className="w-full px-4 py-3 rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-enterprise resize-none shadow-sm text-sm"
              required
            />
          </div>

          {/* Fila 3: Tarjetas de Severidad */}
          <div className="space-y-3">
            <label className="text-sm font-semibold text-foreground">
              Nivel de Impacto (Prioridad Reportada)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SEVERITY_OPTIONS.map((option) => {
                const isSelected = clientSeverity === option.value;
                return (
                  <div 
                    key={option.value}
                    onClick={() => setClientSeverity(option.value)}
                    className={`cursor-pointer p-4 rounded-xl border-2 transition-enterprise flex flex-col gap-1.5 ${
                      isSelected 
                        ? 'border-primary bg-primary/5 shadow-sm' 
                        : 'border-border bg-background hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-foreground">
                      <option.icon className={`w-5 h-5 ${option.iconColor}`} />
                      <span>{option.label}</span>
                    </div>
                    <p className={`text-xs leading-relaxed ${isSelected ? 'text-foreground/80' : 'text-muted'}`}>
                      {option.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Fila 4: Archivos (Dropzone) */}
          <div className="space-y-3">
            <label className="text-sm font-semibold text-foreground">
              Evidencia Adjunta <span className="text-muted font-normal">(Opcional)</span>
            </label>
            
            <div 
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              className={`relative border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center transition-enterprise overflow-hidden ${
                isDragging 
                  ? 'border-primary bg-primary/5 scale-[1.01]' 
                  : 'border-border bg-background hover:bg-surface'
              }`}
            >
              <input 
                type="file" 
                multiple 
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                title="Haz clic para adjuntar archivos"
              />
              <UploadCloud className={`w-10 h-10 mb-3 transition-colors ${isDragging ? 'text-primary' : 'text-muted'}`} />
              <p className="text-sm font-medium text-foreground text-center">
                <span className="text-primary hover:underline">Haz clic para adjuntar</span> o arrastra los archivos aquí
              </p>
              <p className="text-xs text-muted mt-2 text-center">
                Límite: 5MB por archivo. Formatos permitidos: JPG, PNG, PDF, DOCX, TXT, CSV.
              </p>
            </div>

            {/* Lista de archivos seleccionados */}
            {selectedFiles.length > 0 && (
              <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedFiles.map((file, index) => (
                  <li key={index} className="flex items-center justify-between p-3 text-sm bg-background border border-border rounded-lg shadow-sm">
                    <div className="flex items-center overflow-hidden gap-3">
                      <div className="p-1.5 bg-surface rounded text-primary border border-border shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <span className="truncate font-medium text-foreground text-xs" title={file.name}>
                        {file.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 ml-2 shrink-0">
                      <span className="text-[10px] font-mono text-muted bg-surface px-1.5 py-0.5 rounded border border-border">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </span>
                      <button 
                        type="button" 
                        onClick={() => removeFile(index)}
                        className="p-1 text-muted hover:text-sla-danger hover:bg-sla-danger-bg rounded transition-colors focus:outline-none"
                        title="Quitar archivo"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Fila 5: Botones de Acción */}
          <div className="pt-6 border-t border-border flex flex-col-reverse sm:flex-row gap-3 justify-end">
            <Link to="/dashboard" className="w-full sm:w-auto">
              <Button type="button" variant="secondary" className="w-full bg-background hover:bg-surface border-border text-foreground">
                Cancelar
              </Button>
            </Link>
            <Button type="submit" isLoading={isLoading} className="w-full sm:w-auto min-w-[140px]">
              {isLoading ? 'Enviando...' : 'Enviar Ticket'}
            </Button>
          </div>

        </form>
      </div>
    </div>
  );
}