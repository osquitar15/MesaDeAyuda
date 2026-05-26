import { useState, useEffect, useContext } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import api from '../services/api';
import { 
  ArrowLeft, 
  Search, 
  Edit2, 
  ShieldAlert, 
  ShieldCheck, 
  UserCog, 
  Mail, 
  X,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Copy
} from 'lucide-react';

export default function UserManagement() {
  const { user } = useContext(AuthContext);
  
  const [users, setUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  
  // =========================================
  // ESTADOS: Modal de Edición
  // =========================================
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editFormData, setEditFormData] = useState({ username: '', email: '', phone: '', role: '', new_password: '' });
  const [isSaving, setIsSaving] = useState(false);

  // =========================================
  // ESTADOS: Modal de Generación de Licencia (Fix)
  // =========================================
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState('client');
  const [isInviting, setIsInviting] = useState(false);
  const [generatedCode, setGeneratedCode] = useState(null);
  const [inviteError, setInviteError] = useState(null);
  const [copied, setCopied] = useState(false);

  const fetchUsers = async () => {
    try {
      const response = await api.get('/admin/users');
      setUsers(response.data.users);
    } catch (error) {
      console.error("Error al cargar usuarios:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') fetchUsers();
  }, [user]);

  const filteredUsers = users.filter(u => 
    u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleToggleActive = async (targetUser) => {
    try {
      await api.put(`/admin/users/${targetUser.id}`, { is_active: !targetUser.is_active });
      setUsers(users.map(u => u.id === targetUser.id ? { ...u, is_active: !targetUser.is_active } : u));
    } catch (error) {
      alert("Error al cambiar el estado del usuario.");
    }
  };

  const openEditModal = (targetUser) => {
    setEditingUser(targetUser);
    setEditFormData({
      username: targetUser.username,
      email: targetUser.email,
      phone: targetUser.phone || '',
      role: targetUser.role,
      new_password: '' 
    });
    setIsModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const dataToSend = { ...editFormData };
      if (!dataToSend.new_password) delete dataToSend.new_password;

      const response = await api.put(`/admin/users/${editingUser.id}`, dataToSend);
      
      setUsers(users.map(u => u.id === editingUser.id ? response.data.user : u));
      setIsModalOpen(false);
    } catch (error) {
      alert(error.response?.data?.error || "Error al actualizar usuario");
    } finally {
      setIsSaving(false);
    }
  };

  // 🚀 Lógica Corregida: Generar Código en el Backend
  const handleGenerateCodeSubmit = async (e) => {
    e.preventDefault();
    setIsInviting(true);
    setInviteError(null);
    setGeneratedCode(null);
    setCopied(false);

    try {
      // 🛡️ Solo pasamos el rol a la ruta correcta que genera el código
      const response = await api.post('/auth/generate-code', { role: selectedRole });
      setGeneratedCode(response.data.code);
    } catch (error) {
      setInviteError(error.response?.data?.error || 'Error al generar la licencia. Verifica la conexión.');
    } finally {
      setIsInviting(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (user && user.role !== 'admin') return <Navigate to="/dashboard" replace />;

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-500 pb-8">
      
      <div className="flex justify-between items-center">
        <Link to="/dashboard" className="flex items-center text-sm font-medium text-muted hover:text-foreground transition-colors group">
          <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
          Volver al Dashboard
        </Link>
      </div>

      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Directorio de Usuarios</h2>
          <p className="text-sm text-muted mt-1">Gestiona accesos, roles y estados de los miembros de la plataforma.</p>
        </div>
        
        <div className="w-full lg:w-auto flex flex-col sm:flex-row gap-3">
          <div className="w-full sm:w-80 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input 
              type="text" 
              placeholder="Buscar por nombre o correo..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-md border border-border bg-surface text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-enterprise shadow-sm"
            />
          </div>
          
          <Button 
            onClick={() => setIsInviteModalOpen(true)}
            className="flex items-center justify-center gap-2 w-full sm:w-auto whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Generar Licencia
          </Button>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl shadow-enterprise overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-background/50 border-b border-border">
              <tr className="text-xs uppercase tracking-wider text-muted font-semibold">
                <th className="px-6 py-4">Usuario</th>
                <th className="px-6 py-4">Rol del Sistema</th>
                <th className="px-6 py-4">Estado</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="text-muted font-medium">Cargando directorio...</p>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-muted">
                    No se encontraron usuarios que coincidan con la búsqueda.
                  </td>
                </tr>
              ) : (
                filteredUsers.map(u => {
                  const initials = u.username.substring(0, 2).toUpperCase();
                  return (
                    <tr key={u.id} className="hover:bg-background/50 transition-colors group">
                      
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0 border border-primary/20">
                            {initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-semibold text-foreground">{u.username}</span>
                            <span className="text-xs text-muted flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3" /> {u.email}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider border ${
                          u.role === 'admin' 
                            ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-600/10 dark:text-blue-400 dark:border-blue-500/50' :
                          u.role === 'tech' 
                            ? 'bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-500/10 dark:text-yellow-400 dark:border-yellow-500/50' :
                            'bg-gray-100 text-gray-800 border-gray-300 dark:bg-white/5 dark:text-gray-400 dark:border-white/10'
                        }`}>
                          {u.role === 'admin' && <UserCog className="w-3 h-3 mr-1" />}
                          {u.role}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider border ${
                          u.is_active 
                            ? 'bg-success-bg text-success border-success/30 dark:border-success/50 dark:bg-success/10' 
                            : 'bg-danger-bg text-danger border-danger/40 dark:border-danger dark:bg-danger/20'
                        }`}>
                          {u.is_active ? 'Activo' : 'Bloqueado'}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => openEditModal(u)} 
                            className="p-1.5 text-muted hover:text-primary hover:bg-primary/10 rounded-md transition-colors"
                            title="Editar usuario"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          
                          <button 
                            onClick={() => handleToggleActive(u)} 
                            className={`p-1.5 rounded-md transition-colors ${
                              u.is_active 
                                ? 'text-muted hover:text-danger hover:bg-danger/10' 
                                : 'text-muted hover:text-success hover:bg-success/10'
                            }`}
                            title={u.is_active ? "Bloquear acceso" : "Restaurar acceso"}
                          >
                            {u.is_active ? <ShieldAlert className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==========================================
          MODAL DE EDICIÓN ENTERPRISE
      ========================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-surface border border-border rounded-xl shadow-enterprise-floating w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-5 border-b border-border">
              <h3 className="text-lg font-bold text-foreground">Editar Perfil de Usuario</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-muted hover:text-foreground transition-colors p-1 rounded-md hover:bg-background">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              <Input 
                label="Nombre Completo" 
                value={editFormData.username} 
                onChange={e => setEditFormData({...editFormData, username: e.target.value})} 
                required 
              />
              <Input 
                label="Correo Electrónico" 
                type="email" 
                value={editFormData.email} 
                onChange={e => setEditFormData({...editFormData, email: e.target.value})} 
                required 
              />
              <Input 
                label="Teléfono" 
                value={editFormData.phone} 
                onChange={e => setEditFormData({...editFormData, phone: e.target.value})} 
              />
              
              <div className="flex flex-col gap-1.5 pt-2">
                <label className="text-sm font-semibold text-foreground">Rol del Sistema</label>
                <select 
                  value={editFormData.role} 
                  onChange={e => setEditFormData({...editFormData, role: e.target.value})}
                  className="px-3 py-2 rounded-md border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-enterprise"
                >
                  <option value="client">Cliente Normal</option>
                  <option value="tech">Técnico de Soporte</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>

              <div className="pt-2">
                <Input 
                  label="Nueva Contraseña" 
                  type="password" 
                  placeholder="Dejar en blanco para conservar actual" 
                  value={editFormData.new_password} 
                  onChange={e => setEditFormData({...editFormData, new_password: e.target.value})} 
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-6 border-t border-border mt-6">
                <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)} className="bg-background border-border text-foreground hover:bg-surface">
                  Cancelar
                </Button>
                <Button type="submit" isLoading={isSaving} className="min-w-[120px]">
                  Guardar Cambios
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL DE GENERACIÓN DE LICENCIA (FIX)
      ========================================== */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-surface border border-border rounded-xl shadow-enterprise-floating w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-5 border-b border-border">
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                Generar Licencia de Acceso
              </h3>
              <button 
                onClick={() => {
                  setIsInviteModalOpen(false);
                  setGeneratedCode(null);
                  setInviteError(null);
                }} 
                className="text-muted hover:text-foreground transition-colors p-1 rounded-md hover:bg-background"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {generatedCode ? (
              <div className="p-8 text-center space-y-5 animate-in fade-in duration-300">
                <div className="w-16 h-16 bg-success-bg text-success rounded-full flex items-center justify-center mx-auto border-4 border-success/20">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-xl font-bold text-foreground mb-1">Licencia Generada</h4>
                  <p className="text-sm text-muted">Copia este código y envíalo al usuario para que complete su registro corporativo.</p>
                </div>
                
                <div className="p-4 bg-background border border-border rounded-lg relative group">
                  <p className="text-2xl font-mono font-bold text-primary tracking-widest">{generatedCode}</p>
                  <button 
                    onClick={copyToClipboard}
                    className="absolute top-2 right-2 p-2 rounded-md hover:bg-surface text-muted hover:text-foreground transition-colors"
                    title="Copiar código"
                  >
                    {copied ? <CheckCircle2 className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                
                <Button 
                  onClick={() => {
                    setIsInviteModalOpen(false);
                    setGeneratedCode(null);
                  }} 
                  className="w-full"
                >
                  Cerrar
                </Button>
              </div>
            ) : (
              <form onSubmit={handleGenerateCodeSubmit} className="p-5 space-y-5">
                {inviteError && (
                  <div className="p-3 bg-danger-bg border border-danger/20 text-danger rounded-lg flex items-start gap-2 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{inviteError}</span>
                  </div>
                )}

                <div className="flex flex-col gap-1.5 pt-1">
                  <label className="text-sm font-semibold text-foreground">Asignar Rol de Sistema</label>
                  <select 
                    value={selectedRole} 
                    onChange={e => setSelectedRole(e.target.value)}
                    className="px-3 py-2.5 rounded-md border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-enterprise w-full"
                  >
                    <option value="client">Usuario Normal (Cliente)</option>
                    <option value="tech">Técnico de Soporte</option>
                    <option value="admin">Administrador del Sistema</option>
                  </select>
                  <p className="text-xs text-muted mt-2">Se generará un token criptográfico único asociado a este nivel de permisos.</p>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-border mt-2">
                  <Button type="button" variant="secondary" onClick={() => setIsInviteModalOpen(false)} className="bg-background border-border text-foreground hover:bg-surface">
                    Cancelar
                  </Button>
                  <Button type="submit" isLoading={isInviting} className="min-w-[140px]">
                    Generar Código
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
}