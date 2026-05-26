import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';


// --- Páginas Públicas ---
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

// --- Páginas Privadas ---
import Dashboard from './pages/Dashboard';
import CreateTicket from './pages/CreateTicket'; 
import TicketDetail from './pages/TicketDetail';
import SettingsLayout from './pages/settings/SettingsLayout';
import UserManagement from './pages/UserManagement'; 
import AdminDashboard from './pages/AdminDashboard';
import Tickets from './pages/Tickets';

// --- Componentes de Arquitectura y Seguridad ---
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { NotificationProvider } from './context/NotificationContext';
import AdminLayout from './layouts/AdminLayout';
import ProfileSettings from './pages/settings/ProfileSettings';
import SecuritySettings from './pages/settings/SecuritySettings';
import ErrorBoundary from './components/ErrorBoundary';

function App() {
    return (
        <ErrorBoundary>
            <AuthProvider>
                <SocketProvider> 
                        <Toaster 
                            position="top-right"
                            toastOptions={{
                                duration: 4000,
                                style: { background: '#363636', color: '#fff', borderRadius: '10px' },
                                success: { style: { background: '#059669', color: 'white' } },
                                error: { style: { background: '#ef4444', color: 'white' } },
                            }}
                        />

                        <Router>
                            <Routes>
                                {/* =========================================
                                    RUTAS PÚBLICAS (Sin Layout)
                                ========================================= */}
                                <Route path="/login" element={<Login />} />
                                <Route path="/register" element={<Register />} />
                                <Route path="/forgot-password" element={<ForgotPassword />} />
                                <Route path="/reset-password/:token" element={<ResetPassword />} />

                                {/* =========================================
                                    RUTAS PRIVADAS (Requieren Sesión)
                                ========================================= */}
                                <Route element={<ProtectedRoute />}>
                                    
                                    {/* 📦 Wrapper del Layout Principal */}
                                    <Route element={<AdminLayout />}>
                                        <Route path="/dashboard" element={<Dashboard />} />
                                        
                                        {/* 📌 DOMINIO: TICKETS */}
                                        {/* Nota: Faltaría el componente <TicketsList /> para la ruta principal /tickets */}
                                        <Route path="/tickets" element={<Tickets />} />
                                        <Route path="/tickets/new" element={<CreateTicket />} />
                                        <Route path="/tickets/:id" element={<TicketDetail />} />

                                        {/* 📌 DOMINIO: CONFIGURACIÓN (Account Center) */}
                                        <Route path="/settings" element={<SettingsLayout />}>
                                            <Route index element={<Navigate to="profile" replace />} />
                                            <Route path="profile" element={<ProfileSettings />} />
                                            <Route path="security" element={<SecuritySettings />} />
                                        </Route>
                                        
                                        {/* 🛡️ RUTAS RESTRINGIDAS (Solo Admin) */}
                                        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                                            <Route path="/admin/dashboard" element={<AdminDashboard />} />
                                            <Route path="/admin/users" element={<UserManagement />} />
                                        </Route>
                                    </Route>

                                </Route>

                                {/* =========================================
                                    REDIRECCIONES DE LEGADO Y FALLBACKS 404
                                ========================================= */}
                                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                                <Route path="/create-ticket" element={<Navigate to="/tickets/new" replace />} />
                                <Route path="*" element={<Navigate to="/dashboard" replace />} />
                            </Routes>
                        </Router>
                </SocketProvider>
            </AuthProvider>
        </ErrorBoundary>
    );
}

export default App;