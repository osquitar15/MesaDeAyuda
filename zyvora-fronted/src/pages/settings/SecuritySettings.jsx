import { useState, useEffect } from 'react';
import { Key, Monitor, Activity, AlertTriangle, LogOut, Loader2, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api'; 
import { useAuth } from '../../context/AuthContext'; // Asumiendo que tienes un hook para forzar el logout visual

export default function SecuritySettings() {
  const { logout } = useAuth(); // O tu método para limpiar el local storage si es necesario
  const [dashboard, setDashboard] = useState({ active_sessions: [], security_logs: [] });
  const [loading, setLoading] = useState(true);
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '' });
  const [changingPass, setChangingPass] = useState(false);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    fetchSecurityData();
  }, []);

  const fetchSecurityData = async () => {
    try {
      const res = await api.get('/users/security/dashboard');
      setDashboard(res.data);
    } catch (err) {
      toast.error('Error al cargar el panel de seguridad');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setChangingPass(true);
    try {
      await api.put('/users/password', passwords);
      toast.success('Contraseña actualizada con éxito');
      setPasswords({ current_password: '', new_password: '' });
      // Refrescar para ver el nuevo log de seguridad
      fetchSecurityData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al cambiar la contraseña');
    } finally {
      setChangingPass(false);
    }
  };

  const handleRevokeAll = async () => {
    if (!window.confirm('¿Estás seguro? Esto cerrará tu sesión en todos los dispositivos actuales.')) return;
    
    setRevoking(true);
    try {
      await api.post('/users/security/revoke-all');
      toast.success('Todas las sesiones han sido revocadas');
      // Al revocar, el token actual también muere. Forzamos la salida al login.
      if (logout) logout(); 
      else window.location.href = '/login';
    } catch (err) {
      toast.error('Error al revocar sesiones');
      setRevoking(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 text-muted">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Cargando datos de seguridad...
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      
      {/* 1. CAMBIO DE CONTRASEÑA */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Key className="w-5 h-5 text-foreground" />
          <h3 className="text-lg font-semibold text-foreground">Cambiar Contraseña</h3>
        </div>
        <form onSubmit={handlePasswordChange} className="max-w-md space-y-4">
          
          {/* Input Contraseña Actual */}
          <div className="relative">
            <input 
              type={showCurrentPass ? "text" : "password"}
              required
              value={passwords.current_password}
              onChange={(e) => setPasswords({...passwords, current_password: e.target.value})}
              placeholder="Contraseña actual"
              className="w-full p-3 bg-background rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none text-sm pr-10"
            />
            <button 
              type="button" 
              onClick={() => setShowCurrentPass(!showCurrentPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition-colors"
            >
              {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Input Nueva Contraseña */}
          <div className="relative">
            <input 
              type={showNewPass ? "text" : "password"}
              required
              value={passwords.new_password}
              onChange={(e) => setPasswords({...passwords, new_password: e.target.value})}
              placeholder="Nueva contraseña"
              className="w-full p-3 bg-background rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none text-sm pr-10"
            />
            <button 
              type="button" 
              onClick={() => setShowNewPass(!showNewPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition-colors"
            >
              {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <button 
            type="submit"
            disabled={changingPass}
            className="flex items-center justify-center w-full p-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-enterprise disabled:opacity-70"
          >
            {changingPass ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Actualizar Contraseña'}
          </button>
        </form>
      </section>

      <hr className="border-border" />

      {/* 2. SESIONES ACTIVAS */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Monitor className="w-5 h-5 text-foreground" />
            <h3 className="text-lg font-semibold text-foreground">Dispositivos Activos</h3>
          </div>
          <button 
            onClick={handleRevokeAll}
            disabled={revoking}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-destructive bg-destructive/10 rounded-lg hover:bg-destructive/20 transition-enterprise"
          >
            {revoking ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
            Cerrar todas las sesiones
          </button>
        </div>
        <div className="space-y-3">
          {dashboard?.active_sessions?.length === 0 ? (
            <p className="text-sm text-muted">No hay sesiones activas adicionales.</p>
          ) : (
            dashboard?.active_sessions?.map((session) => (
              <div key={session.id} className="flex items-center justify-between p-4 bg-background border border-border rounded-xl">
                <div>
                  <p className="text-sm font-medium text-foreground">{session.device_info || 'Dispositivo Desconocido'}</p>
                  <p className="text-xs text-muted mt-1">IP: {session.ip_address} • Expira: {new Date(session.expires_at).toLocaleDateString()}</p>
                </div>
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
              </div>
            ))
          )}
        </div>
      </section>

      <hr className="border-border" />

      {/* 3. HISTORIAL DE SEGURIDAD (AUDITORÍA) */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Activity className="w-5 h-5 text-foreground" />
          <h3 className="text-lg font-semibold text-foreground">Registro de Actividad</h3>
        </div>
        <div className="bg-background border border-border rounded-xl overflow-hidden">
          {dashboard?.security_logs?.length === 0 ? (
            <div className="p-4 text-sm text-muted">No hay registros recientes.</div>
          ) : (
            <ul className="divide-y divide-border">
              {dashboard?.security_logs?.map((log) => (
                <li key={log.id} className="p-4 flex items-start gap-4 hover:bg-surface/50 transition-colors">
                  <div className={`mt-0.5 p-1.5 rounded-full ${log.severity === 'CRITICAL' || log.severity === 'WARNING' ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-500'}`}>
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{log.event_type.replace(/_/g, ' ')}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {new Date(log.created_at).toLocaleString()} • IP: {log.ip_address}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

    </div>
  );
}