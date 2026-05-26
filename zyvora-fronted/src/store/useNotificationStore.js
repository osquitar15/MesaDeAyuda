import { create } from 'zustand';
import api from '../services/api'; // Ajusta esta ruta si tu api.js está en otra carpeta

export const useNotificationStore = create((set, get) => ({
    notifications: [],
    unreadCount: 0,
    loading: false,

    fetchNotifications: async () => {
        set({ loading: true });
        try {
            // 🛡️ Utilizamos Axios (api) para aprovechar el baseURL global y los interceptores
            const response = await api.get('/notifications/');
            
            set({ 
                notifications: response.data.notifications, 
                unreadCount: response.data.unread_count,
                loading: false 
            });
        } catch (error) {
            console.error("❌ Notification fetch error:", error.response?.data || error.message);
            set({ loading: false });
        }
    },

    markAsRead: async (id) => {
        // Optimistic UI Update: Actualizamos la UI inmediatamente para una experiencia fluida
        set((state) => ({
            notifications: state.notifications.map(n => 
                n.id === id ? { ...n, is_read: true } : n
            ),
            unreadCount: Math.max(0, state.unreadCount - 1)
        }));

        try {
            // 🛡️ Axios inyectará automáticamente el X-CSRF-Token y el X-Request-ID
            await api.patch(`/notifications/${id}/read`);
        } catch (error) {
            console.error("❌ Falló markAsRead:", error.response?.data || error.message);
        }
    },

    markAllAsRead: async () => {
        // Optimistic UI Update
        set((state) => ({
            notifications: state.notifications.map(n => ({ ...n, is_read: true })),
            unreadCount: 0
        }));

        try {
            // 🛡️ Axios inyectará automáticamente el X-CSRF-Token y el X-Request-ID
            await api.patch('/notifications/read-all');
        } catch (error) {
            console.error("❌ Falló markAllAsRead:", error.response?.data || error.message);
        }
    },

    addRealtimeNotification: (newNotification) => {
        set((state) => {
            if (state.notifications.some(n => n.id === newNotification.id)) return state;
            return {
                notifications: [newNotification, ...state.notifications],
                unreadCount: state.unreadCount + 1
            };
        });
    },

    syncRealtimeRead: (id) => {
        set((state) => ({
            notifications: state.notifications.map(n => 
                n.id === id ? { ...n, is_read: true } : n
            ),
            unreadCount: Math.max(0, state.notifications.filter(n => !n.is_read && n.id !== id).length)
        }));
    },

    syncRealtimeAllRead: () => {
        set((state) => ({
            notifications: state.notifications.map(n => ({ ...n, is_read: true })),
            unreadCount: 0
        }))
    }
}));