import React, { createContext, useState, useEffect, useContext } from 'react';
import { getNotifications, markNotificationAsRead } from '../services/notificationService';
import { AuthContext } from './AuthContext'; 
import { useSocket } from './SocketContext'; 
import toast from 'react-hot-toast'; 

export const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    
    const { user } = useContext(AuthContext); 
    const { socket, isConnected } = useSocket(); 

    const fetchNotifications = async () => {
        if (!user) return; 
        
        try {
            const data = await getNotifications();
            setNotifications(data.notifications);
            
            const unread = data.notifications.filter(n => !n.is_read).length;
            setUnreadCount(unread);
        } catch (error) {
            console.error("Error obteniendo notificaciones:", error);
        }
    };

    const markAsRead = async (id) => {
        try {
            // Optimistic UI Update: Actualizamos instantáneamente la UI local
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));

            await markNotificationAsRead(id);
            // Ya no llamamos a fetchNotifications() aquí, el WS y el Optimistic Update hacen el trabajo
        } catch (error) {
            console.error("Error marcando como leída:", error);
            fetchNotifications(); // Fallback de recuperación si falla la red
        }
    };

    // ⏱️ EFECTO 1: El polling clásico (Coexistencia temporal solicitada)
    useEffect(() => {
        if (user) {
            fetchNotifications();
            
            const interval = setInterval(() => {
                fetchNotifications();
            }, 30000);

            return () => clearInterval(interval);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user]);

    // 🚀 EFECTO 2: Listeners de WebSockets Avanzados
    useEffect(() => {
        if (socket && isConnected) {
            console.log("🎧 Escuchando eventos realtime de notificaciones Multi-Tab...");

            const handleNewNotification = (newNotification) => {
                const safeNotification = {
                    id: newNotification.id || `temp_ws_${Date.now()}`,
                    title: newNotification.title || "Nueva Notificación",
                    message: newNotification.message || "Tienes una actualización",
                    is_read: false,
                    created_at: newNotification.created_at || new Date().toISOString(),
                    is_alert: newNotification.is_alert || false
                };

                setNotifications(prev => [safeNotification, ...prev]);
                setUnreadCount(prev => prev + 1);

                if (safeNotification.is_alert) {
                    toast.error(`${safeNotification.title}\n${safeNotification.message}`, {
                        duration: 6000, icon: '🔥',
                    });
                } else {
                    toast(`${safeNotification.title}\n${safeNotification.message}`, {
                        duration: 5000, icon: '🔔',
                    });
                }
            };

            // 🔄 Listeners de Sincronización Multi-Tab
            const handleNotificationReadSync = (data) => {
                setNotifications(prev => prev.map(n => n.id === data.id ? { ...n, is_read: true } : n));
                setUnreadCount(prev => {
                    const nextCount = prev - 1;
                    return nextCount > 0 ? nextCount : 0;
                });
            };

            const handleAllNotificationsReadSync = () => {
                setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
                setUnreadCount(0);
            };

            // Suscripción
            socket.on('new_notification', handleNewNotification);
            socket.on('notification_read_sync', handleNotificationReadSync);
            socket.on('all_notifications_read_sync', handleAllNotificationsReadSync);

            // 🧹 CLEANUP ESTRICTO
            return () => {
                socket.off('new_notification', handleNewNotification);
                socket.off('notification_read_sync', handleNotificationReadSync);
                socket.off('all_notifications_read_sync', handleAllNotificationsReadSync);
            };
        }
    }, [socket, isConnected]);

    return (
        <NotificationContext.Provider value={{ notifications, unreadCount, markAsRead, fetchNotifications }}>
            {children}
        </NotificationContext.Provider>
    );
};