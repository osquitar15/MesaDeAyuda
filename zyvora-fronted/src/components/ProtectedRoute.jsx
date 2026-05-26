import { useContext } from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export const ProtectedRoute = ({ allowedRoles }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  // 1. Estado de carga UI consistente con el theme
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-muted">Verificando credenciales...</p>
        </div>
      </div>
    );
  }

  // 2. Sin sesión -> Login
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. 🛡️ RBAC Enterprise
  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = user.role?.toLowerCase();
    const rolesPermitidos = allowedRoles.map(r => r.toLowerCase());

    console.log("🕵️ AUDITORÍA RBAC:", {
      usuario: user.username,
      rol_detectado: userRole,
      roles_requeridos: rolesPermitidos,
      tiene_acceso: rolesPermitidos.includes(userRole)
    });

    if (!rolesPermitidos.includes(userRole)) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  // 4. 🚀 Si pasa las pruebas, renderiza las rutas hijas definidas en App.jsx
  return <Outlet />;
};