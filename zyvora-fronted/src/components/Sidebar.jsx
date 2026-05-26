import { NavLink } from 'react-router-dom';
import logoZyvora from '../assets/logo-zyvora.svg';
import { 
  LayoutDashboard, 
  Ticket, 
  Users, 
  BarChart3,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext'; 

export default function Sidebar({ isOpen, setIsOpen }) {
  const { user } = useAuth(); 

  const menuItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, allowedRoles: ['admin', 'tech', 'client', 'user'] },
    { name: 'Tickets', path: '/tickets', icon: Ticket, allowedRoles: ['admin', 'tech', 'client', 'user'] },
    { name: 'Usuarios', path: '/admin/users', icon: Users, allowedRoles: ['admin'] },
    { name: 'Analíticas SLA', path: '/admin/dashboard', icon: BarChart3, allowedRoles: ['admin'] },
    // Eliminamos la ruta de Configuración para limpiar la UI
  ];

  const filteredMenu = menuItems.filter(item => 
    !item.allowedRoles || (user && item.allowedRoles.includes(user.role))
  );

  return (
    <>
      {/* OVERLAY OSCURO PARA MÓVIL */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* CONTENEDOR SIDEBAR */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 flex-shrink-0 bg-surface border-r border-border flex flex-col transition-transform duration-300 ease-in-out shadow-lg lg:shadow-none
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo Area */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-border">
          <div className="flex items-center">
            
            {/* 🚀 LOGO REFINADO: Más grande y con bordes suavizados */}
            <div className="h-10 w-10 flex-shrink-0 flex items-center justify-center mr-3 relative group transition-enterprise">
              {/* Resplandor trasero adaptado */}
              <div className="absolute inset-0 bg-accent blur-md opacity-0 dark:opacity-30 transition-opacity duration-500 rounded-lg scale-105"></div>
              
              {/* Imagen SVG con apariencia de ícono App */}
              <img 
                src={logoZyvora} 
                alt="Zyvora Logo" 
                className="w-full h-full object-contain relative z-10 transition-transform group-hover:scale-105 bg-white rounded-lg shadow-sm p-0.5"
              />
            </div>
            
            <span className="font-semibold text-xl tracking-tight text-foreground">Zyvora</span>
          </div>
          
          {/* Botón cerrar (Solo visible en móvil) */}
          <button 
            onClick={() => setIsOpen(false)}
            className="lg:hidden p-1.5 -mr-2 rounded-md text-muted hover:text-foreground hover:bg-background transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links Dinámicos */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {filteredMenu.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              onClick={() => setIsOpen(false)} 
              className={({ isActive }) =>
                `flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-enterprise group ${
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted hover:bg-background hover:text-foreground'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon className={`mr-3 h-5 w-5 flex-shrink-0 transition-enterprise ${isActive ? 'text-primary' : 'text-muted group-hover:text-foreground'}`} />
                  {item.name}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}