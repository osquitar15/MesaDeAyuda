import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Settings, LogOut, Shield } from 'lucide-react'; // Eliminamos 'User' de los imports

export default function UserDropdown() {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // UX: Cerrar el menú si el usuario hace clic afuera
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Iniciales para el Avatar
  const initials = user?.username ? user.username.substring(0, 2).toUpperCase() : 'US';

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Botón Trigger (Avatar) */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-center w-9 h-9 rounded-full bg-primary/10 border border-primary/20 hover:ring-2 hover:ring-primary/50 transition-all focus:outline-none"
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <span className="text-sm font-bold text-primary">{initials}</span>
      </button>

      {/* Menú Desplegable */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-surface border border-border rounded-xl shadow-enterprise py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          
          {/* Header del Dropdown (Info del Usuario) */}
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-medium text-foreground truncate">{user?.username}</p>
            <p className="text-xs text-muted truncate mt-0.5">{user?.email}</p>
            <div className="flex items-center mt-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary uppercase tracking-wider">
                {user?.role === 'admin' && <Shield className="w-3 h-3 mr-1" />}
                {user?.role}
              </span>
            </div>
          </div>

          {/* Enlaces Unificados */}
          <div className="py-1.5">
            <Link 
              to="/settings" 
              onClick={() => setIsOpen(false)}
              className="flex items-center px-4 py-2 text-sm text-foreground hover:bg-background transition-colors group"
            >
              <Settings className="w-4 h-4 mr-3 text-muted group-hover:text-primary transition-colors" />
              Configuración de Cuenta
            </Link>
          </div>

          {/* Footer del Dropdown (Logout) */}
          <div className="py-1.5 border-t border-border">
            <button 
              onClick={() => {
                setIsOpen(false);
                logout();
              }}
              className="w-full flex items-center px-4 py-2 text-sm text-sla-danger hover:bg-sla-danger-bg transition-colors"
            >
              <LogOut className="w-4 h-4 mr-3" />
              Cerrar Sesión
            </button>
          </div>
        </div>
      )}
    </div>
  );
}