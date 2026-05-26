import { useState, useEffect } from 'react';
import { Save, Loader2, User } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

export default function ProfileSettings() {
  const [profile, setProfile] = useState({ full_name: '', job_title: '', phone: '' });
  const [accountInfo, setAccountInfo] = useState({ email: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Cargar perfil del backend
    api.get('/users/profile')
      .then(res => {
        setProfile(res.data.profile || { full_name: '', job_title: '', phone: '' });
        setAccountInfo({ email: res.data.email });
      })
      .catch(() => toast.error('Error cargando perfil'))
      .finally(() => setLoading(false));
  }, []);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await api.put('/users/profile', profile);
      toast.success('Cambios guardados exitosamente');
    } catch (err) {
      toast.error('Error al guardar los cambios');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-muted text-sm">Cargando perfil...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="p-2 bg-primary/10 rounded-lg">
          <User className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">Información Personal</h3>
          <p className="text-sm text-muted">Actualiza tus datos básicos y de contacto.</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 max-w-3xl">
        {/* Nombre */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted uppercase tracking-wider">Nombre Completo</label>
          <input 
            value={profile.full_name || ''}
            onChange={(e) => setProfile({...profile, full_name: e.target.value})}
            placeholder="Ej. Fhillip Protas"
            className="w-full p-3 bg-background rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none transition-all text-sm"
          />
        </div>
        
        {/* Cargo */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted uppercase tracking-wider">Cargo / Rol</label>
          <input 
            value={profile.job_title || ''}
            onChange={(e) => setProfile({...profile, job_title: e.target.value})}
            placeholder="Ej. Tech Lead"
            className="w-full p-3 bg-background rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none transition-all text-sm"
          />
        </div>

        {/* Teléfono */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted uppercase tracking-wider">Teléfono (Opcional)</label>
          <input 
            value={profile.phone || ''}
            onChange={(e) => setProfile({...profile, phone: e.target.value})}
            placeholder="+57 300 000 0000"
            className="w-full p-3 bg-background rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none transition-all text-sm"
          />
        </div>

        {/* Correo (Solo Lectura) */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted uppercase tracking-wider">Correo Electrónico</label>
          <input 
            value={accountInfo.email || ''}
            disabled
            className="w-full p-3 bg-surface rounded-lg border border-border text-muted cursor-not-allowed text-sm opacity-70"
          />
        </div>
      </div>

      <button 
        onClick={saveProfile}
        disabled={saving}
        className="flex items-center justify-center min-w-[160px] gap-2 px-6 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-enterprise"
      >
        {saving ? <Loader2 className="animate-spin w-4 h-4" /> : <Save className="w-4 h-4" />}
        Guardar Cambios
      </button>

    </div>
  );
}