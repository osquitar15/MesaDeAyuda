import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { Menu, ChevronRight } from 'lucide-react'; 
import NotificationBell from '../components/NotificationBell';
import UserDropdown from '../components/UserDropdown';
import ThemeToggle from '../components/ui/ThemeToggle';
import { useNotificationSockets } from '../hooks/useNotificationSockets'; 

export default function AdminLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  useNotificationSockets();

  // Generamos los segmentos de la URL para las migas de pan (Breadcrumbs)
  const pathnames = location.pathname.split('/').filter((x) => x);

  return (
    <div className="flex h-[100dvh] w-full bg-background overflow-hidden text-foreground transition-enterprise">
      <Sidebar isOpen={isMobileMenuOpen} setIsOpen={setIsMobileMenuOpen} />

      <div className="flex flex-col flex-1 w-full overflow-hidden relative">
        
        {/* 🚀 APLICAMOS GLASSMORPHISM */}
        <header className="h-16 flex-shrink-0 bg-surface/80 backdrop-blur-md border-b border-border flex items-center justify-between px-4 sm:px-6 transition-enterprise z-20">
          
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="p-2 -ml-2 mr-2 rounded-md hover:bg-muted/10 text-muted hover:text-foreground transition-colors lg:hidden focus:outline-none focus:ring-2 focus:ring-primary/50"
              aria-label="Abrir menú"
            >
              <Menu className="w-6 h-6" />
            </button>

            {/* 🍞 BREADCRUMBS ENTERPRISE (Sustituye al buscador) */}
            <nav className="hidden sm:flex items-center text-sm font-medium">
              <span className="text-muted">Zyvora</span>
              
              {pathnames.map((value, index) => {
                const isLast = index === pathnames.length - 1;
                // Capitalizamos la primera letra de la ruta
                const title = value.charAt(0).toUpperCase() + value.slice(1);
                
                return (
                  <div key={value} className="flex items-center">
                    <ChevronRight className="w-4 h-4 mx-1 text-muted/50" />
                    <span className={isLast ? "text-foreground" : "text-muted"}>
                      {title}
                    </span>
                  </div>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <ThemeToggle /> 
            
            <NotificationBell />
            
            <div className="hidden sm:block h-6 w-px bg-border"></div>
            
            <UserDropdown />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 transition-enterprise relative scroll-smooth">
          <div className="max-w-7xl mx-auto pb-12">
            <Outlet /> 
          </div>
        </main>
      </div>
    </div>
  );
}