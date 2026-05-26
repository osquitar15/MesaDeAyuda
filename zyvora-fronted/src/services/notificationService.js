import api from './api';

// Ya no necesitamos inyectar el token manualmente, 
// el interceptor de api.js lo hace automáticamente por nosotros.

export const getNotifications = async () => {
    // api.js ya tiene la baseURL configurada como '/api'
    const response = await api.get('/notifications/');
    return response.data;
};

export const markNotificationAsRead = async (id) => {
    const response = await api.put(`/notifications/${id}/read`);
    return response.data;
};