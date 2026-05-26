import { useEffect } from 'react';
import { useSocket } from '../context/SocketContext';
import { useNotificationStore } from '../store/useNotificationStore';
// Opcional: Si tienes Sonner o react-toastify, impórtalo aquí
// import { toast } from 'sonner';

export const useNotificationSockets = () => {
    const { socket, isConnected } = useSocket();
    const { 
        fetchNotifications, 
        addRealtimeNotification, 
        syncRealtimeRead, 
        syncRealtimeAllRead 
    } = useNotificationStore();

    // Carga inicial al montar el hook
    useEffect(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    // Listener de Sockets
    useEffect(() => {
        if (!socket || !isConnected) return;

        const handleNewNotification = (payload) => {
            console.log("🔔 Nueva notificación realtime:", payload);
            addRealtimeNotification(payload);
            
            // 🚀 UX Enterprise: Lanzar Toast (Ajusta esto según tu librería de Toasts)
            // toast(payload.title, { description: payload.message });
        };

        const handleReadSync = (payload) => {
            console.log("🔄 Sincronizando lectura de pestaña paralela:", payload.id);
            syncRealtimeRead(payload.id);
        };

        const handleAllReadSync = () => {
            console.log("🔄 Sincronizando limpieza masiva de pestaña paralela");
            syncRealtimeAllRead();
        };

        // Suscribirse a eventos
        socket.on('new_notification', handleNewNotification);
        socket.on('notification_read_sync', handleReadSync);
        socket.on('all_notifications_read_sync', handleAllReadSync);

        // Cleanup function (Evita memory leaks y múltiples listeners)
        return () => {
            socket.off('new_notification', handleNewNotification);
            socket.off('notification_read_sync', handleReadSync);
            socket.off('all_notifications_read_sync', handleAllReadSync);
        };
    }, [socket, isConnected, addRealtimeNotification, syncRealtimeRead, syncRealtimeAllRead]);
};