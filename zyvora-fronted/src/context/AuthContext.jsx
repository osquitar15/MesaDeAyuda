import { createContext, useState, useEffect, useContext } from 'react';
// 🛡️ IMPORTAMOS LAS FUNCIONES DE MEMORIA DE AXIOS
import api, { setCsrfTokens, clearCsrfTokens } from '../services/api';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const initAuth = async () => {
            try {
                const response = await api.get('/users/profile');
                
                // 🛡️ FIX: Si Flask lo envía envuelto en "user", lo tomamos. Si lo envía directo, tomamos "data".
                const userData = response.data.user ? response.data.user : response.data;
                setUser(userData);
                
            } catch (error) {
                console.log("No hay sesión activa o expiró.");
                setUser(null);
            } finally {
                setLoading(false);
            }
        };

        initAuth();
    }, []);

    const login = async (email, password) => {
        try {
            const response = await api.post('/auth/login', { email, password });
            setUser(response.data.user);
            
            // 🛡️ SEGURIDAD ENTERPRISE: Guardamos los CSRF en la memoria volátil (RAM)
            if (response.data.csrf_access_token) {
                setCsrfTokens(
                    response.data.csrf_access_token, 
                    response.data.csrf_refresh_token
                );
            }
            
            return { success: true };
        } catch (error) {
            return { 
                success: false, 
                message: error.response?.data?.error || 'Error al iniciar sesión' 
            };
        }
    };

    const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      console.error("Error al cerrar sesión en el servidor", error);
    } finally {
      setUser(null);
      
      // 🛡️ LIMPIEZA TOTAL: Borramos la memoria RAM y local, PERO preservamos el tema
      clearCsrfTokens();
      const savedTheme = localStorage.getItem('zyvora-theme'); 
      localStorage.clear(); 
      if (savedTheme) localStorage.setItem('zyvora-theme', savedTheme);
        }
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth debe ser usado dentro de un AuthProvider");
    }
    return context;
};