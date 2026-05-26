import React, { useState, useEffect } from 'react';
import { Mail, UserPlus, Shield, Clock, CheckCircle, XCircle, AlertTriangle, Send } from 'lucide-react';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

export const InvitationsPanel = () => {
    const [invitations, setInvitations] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSending, setIsSending] = useState(false);
    
    const [formData, setFormData] = useState({
        email: '',
        role: 'client',
        message: ''
    });

    const fetchInvitations = async () => {
        try {
            const response = await api.get('/auth/invitations');
            setInvitations(response.data);
        } catch (error) {
            toast.error("Error al cargar el historial de invitaciones");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchInvitations();
    }, []);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.email) return toast.error("El correo es obligatorio");

        setIsSending(true);
        // Usamos el endpoint híbrido que ya tenías configurado para aceptar correos
        try {
            await api.post('/auth/generate-code', formData);
            toast.success(`Invitación enviada exitosamente a ${formData.email}`);
            setFormData({ email: '', role: 'client', message: '' });
            fetchInvitations(); // Recargamos la tabla
        } catch (error) {
            const errorMsg = error.response?.data?.error || "Error al enviar la invitación";
            toast.error(errorMsg);
        } finally {
            setIsSending(false);
        }
    };

    const renderStatusBadge = (inv) => {
        if (inv.is_used) {
            return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"><CheckCircle className="w-3 h-3" /> Usado</span>;
        }
        if (inv.is_expired) {
            return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/10 text-red-500 border border-red-500/20"><XCircle className="w-3 h-3" /> Expirado</span>;
        }
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-500 border border-blue-500/20"><Clock className="w-3 h-3" /> Pendiente</span>;
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8 animate-in fade-in duration-500">
            {/* FORMULARIO DE ENVÍO */}
            <div className="lg:col-span-1 bg-surface/80 backdrop-blur-md p-6 rounded-xl shadow-enterprise border border-border flex flex-col transition-enterprise">
                <div className="flex items-center gap-2 mb-6">
                    <div className="p-2 bg-blue-500/10 rounded-lg">
                        <Mail className="w-5 h-5 text-blue-500" />
                    </div>
                    <h2 className="text-lg font-semibold text-foreground">Invitar Usuario</h2>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4 flex-1">
                    <div>
                        <label className="block text-sm font-medium text-foreground mb-1">Correo Electrónico</label>
                        <input 
                            type="email" 
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="ejemplo@empresa.com"
                            className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                            disabled={isSending}
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-foreground mb-1">Rol en el Sistema</label>
                        <select 
                            name="role"
                            value={formData.role}
                            onChange={handleChange}
                            className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                            disabled={isSending}
                        >
                            <option value="client">Cliente (Solicita Soporte)</option>
                            <option value="tech">Técnico (Resuelve Tickets)</option>
                            <option value="admin">Administrador (Control Total)</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-foreground mb-1">Mensaje Personalizado (Opcional)</label>
                        <textarea 
                            name="message"
                            value={formData.message}
                            onChange={handleChange}
                            placeholder="Mensaje de bienvenida o instrucciones..."
                            rows="3"
                            className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
                            disabled={isSending}
                        />
                    </div>

                    <div className="mt-auto pt-4">
                        <button 
                            type="submit" 
                            disabled={isSending}
                            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-600/50 text-white font-medium py-2.5 rounded-lg transition-colors"
                        >
                            {isSending ? (
                                <>
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Enviando...
                                </>
                            ) : (
                                <>
                                    <Send className="w-4 h-4" /> Enviar Invitación Segura
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            {/* TABLA DE HISTORIAL */}
            <div className="lg:col-span-2 bg-surface/80 backdrop-blur-md p-6 rounded-xl shadow-enterprise border border-border flex flex-col transition-enterprise">
                <div className="flex items-center gap-2 mb-6">
                    <div className="p-2 bg-purple-500/10 rounded-lg">
                        <Shield className="w-5 h-5 text-purple-500" />
                    </div>
                    <h2 className="text-lg font-semibold text-foreground">Registro de Auditoría de Invitaciones</h2>
                </div>

                {isLoading ? (
                    <div className="flex-1 flex flex-col gap-3">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="h-14 bg-border/40 animate-pulse rounded-lg"></div>
                        ))}
                    </div>
                ) : invitations.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center bg-background border border-dashed border-border rounded-lg py-12">
                        <UserPlus className="w-12 h-12 text-muted mb-3 opacity-50" />
                        <span className="text-muted text-sm font-medium">No hay invitaciones enviadas aún.</span>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-muted uppercase bg-background border-b border-border">
                                <tr>
                                    <th className="px-4 py-3">Correo Invitado</th>
                                    <th className="px-4 py-3">Rol</th>
                                    <th className="px-4 py-3">Estado</th>
                                    <th className="px-4 py-3 text-right">Fecha de Envío</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invitations.map((inv) => (
                                    <tr key={inv.id} className="border-b border-border hover:bg-background/50 transition-colors">
                                        <td className="px-4 py-3 font-medium text-foreground">
                                            {inv.email || <span className="text-muted italic">Enlace Manual ({inv.code_preview})</span>}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="capitalize text-muted">{inv.role_assigned}</span>
                                        </td>
                                        <td className="px-4 py-3">
                                            {renderStatusBadge(inv)}
                                        </td>
                                        <td className="px-4 py-3 text-right text-muted">
                                            {new Date(inv.created_at).toLocaleDateString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};