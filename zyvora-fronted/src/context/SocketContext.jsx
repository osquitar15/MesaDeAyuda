import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

export const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
    const { user, loading } = useAuth();
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    
    // 🛡️ HARDENING: useRef garantiza acceso a la instancia sin causar re-renders
    const socketRef = useRef(null);

    useEffect(() => {
        if (loading) return;

        // 🛡️ EXTRAEMOS EL ESCUDO: Recuperamos el CSRF token que guardó api.js
        const csrfToken = sessionStorage.getItem('csrf_access');

        if (user) {
            if (socketRef.current) return;

            const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

            const WS_URL = isLocalhost 
                ? 'http://localhost:5000'               
                : 'https://zyvora-api.onrender.com';     

            // 🚀 Inicialización segura
            socketRef.current = io(WS_URL, {
                withCredentials: true, // Crucial: Permite que viaje la cookie HttpOnly
                auth: { csrf_token: csrfToken }, // 🛡️ HARDENING: Inyección del escudo CSRF
                transports: ['websocket', 'polling'], 
                reconnectionAttempts: 10,
                reconnectionDelay: 2000,
                reconnectionDelayMax: 5000,
                autoConnect: true
            });

            // Listeners base del ciclo de vida
            socketRef.current.on('connect', () => {
                console.log('🟢 WS Conectado - ID:', socketRef.current.id);
                setIsConnected(true);
            });

            socketRef.current.on('disconnect', (reason) => {
                console.warn('🔴 WS Desconectado - Razón:', reason);
                setIsConnected(false);
                
                if (reason === 'io server disconnect') {
                    socketRef.current.connect();
                }
            });

            socketRef.current.on('connect_error', (err) => {
                console.error('⚠️ WS Error de Red/Auth:', err.message);
                setIsConnected(false);
            });

            setSocket(socketRef.current);

            return () => {
                if (socketRef.current) {
                    socketRef.current.off('connect');
                    socketRef.current.off('disconnect');
                    socketRef.current.off('connect_error');
                    socketRef.current.disconnect();
                    socketRef.current = null;
                    setSocket(null);
                }
            };
        } else {
            if (socketRef.current) {
                console.log('🔒 WS: Usuario desconectado. Limpiando socket...');
                socketRef.current.disconnect();
                socketRef.current = null;
                setSocket(null);
                setIsConnected(false);
            }
        }
        
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, loading]);

    return (
        <SocketContext.Provider value={{ socket, isConnected }}>
            {children}
        </SocketContext.Provider>
    );
};

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (context === undefined) {
        throw new Error("useSocket debe ser usado dentro de un SocketProvider");
    }
    return context;
};