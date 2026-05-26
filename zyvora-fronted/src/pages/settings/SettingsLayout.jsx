import { NavLink, Outlet } from 'react-router-dom';
import { User, Shield, Sliders } from 'lucide-react';
import { ThemeToggle } from '../../components/ui/ThemeToggle';

export default function SettingsLayout() {
  const tabs = [
    { path: '/settings/profile', name: 'Perfil', icon: User },
    { path: '/settings/security', name: 'Seguridad', icon: Shield },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Encabezado General del Módulo */}
      <div className="flex justify-between items-center bg-surface p-6 rounded-xl border border-border shadow-sm">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Configuración de Plataforma</h2>
          <p className="text-sm text-muted mt-1">Gestiona las preferencias de tu cuenta, seguridad e interfaz.</p>
        </div>
      </div>

      {/* Cuerpo del Módulo: Sub-sidebar + Área de Contenido */}
      <div className="flex flex-col md:flex-row gap-6 items-start">
        
        {/* Menú Lateral Secundario */}
        <aside className="w-full md:w-64 bg-surface rounded-xl border border-border p-2 shrink-0 shadow-sm space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.path}
                to={tab.path}
                className={({ isActive }) =>
                  `w-full flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-enterprise ${
                    isActive 
                      ? 'bg-primary/10 text-primary' 
                      : 'text-muted hover:bg-background hover:text-foreground'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`mr-3 h-4 w-4 shrink-0 ${isActive ? 'text-primary' : 'text-muted'}`} />
                    {tab.name}
                  </>
                )}
              </NavLink>
            );
          })}
        </aside>

        {/* Contenedor Dinámico Derecho (Aquí React Router inyecta la vista) */}
        <main className="flex-1 w-full bg-surface rounded-xl border border-border p-6 md:p-8 shadow-sm min-h-[400px]">
          <Outlet />
        </main>

      </div>
    </div>
  );
}