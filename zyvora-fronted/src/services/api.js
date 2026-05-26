import axios from 'axios';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';

const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

const baseURL = isLocalhost 
    ? 'http://localhost:5000/api' 
    : 'https://zyvora-api.onrender.com/api';

// 🛡️ MEMORIA VOLÁTIL (ENTERPRISE PATTERN)
// Almacenamos los CSRF tokens en RAM, evadiendo la restricción Cross-Origin de las cookies.
let csrfAccessToken = sessionStorage.getItem('csrf_access') || null;
let csrfRefreshToken = sessionStorage.getItem('csrf_refresh') || null;

export const setCsrfTokens = (access, refresh) => {
    if (access) {
        csrfAccessToken = access;
        sessionStorage.setItem('csrf_access', access);
    }
    if (refresh) {
        csrfRefreshToken = refresh;
        sessionStorage.setItem('csrf_refresh', refresh);
    }
};

export const clearCsrfTokens = () => {
    csrfAccessToken = null;
    csrfRefreshToken = null;
    sessionStorage.removeItem('csrf_access');
    sessionStorage.removeItem('csrf_refresh');
};

const api = axios.create({
    baseURL: baseURL, 
    withCredentials: true // Sigue enviando las cookies HttpOnly de sesión automáticamente
    // Eliminamos xsrfCookieName porque ya no leeremos cookies manualmente
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
    failedQueue.forEach(prom => {
        if (error) prom.reject(error);
        else prom.resolve(token);
    });
    failedQueue = [];
};

// 🛡️ REQUEST INTERCEPTOR: Inyecta el CSRF token desde la memoria
api.interceptors.request.use((config) => {
       // Inyectar CSRF Token
       if (csrfAccessToken && !config.url.includes('/auth/refresh')) {
           config.headers['X-CSRF-Token'] = csrfAccessToken;
       }
       // 🛡️ INYECTAR CORRELATION ID
       config.headers['X-Request-ID'] = uuidv4();
       return config;
   }, (error) => Promise.reject(error));

// 🛡️ RESPONSE INTERCEPTOR: Manejo del ciclo de vida del token
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (
            error.response?.status === 401 && 
            !originalRequest._retry &&
            !originalRequest.url.includes('/auth/login') &&
            !originalRequest.url.includes('/auth/refresh')
        ) {
            
            if (isRefreshing) {
                return new Promise(function(resolve, reject) {
                    failedQueue.push({ resolve, reject });
                }).then(() => {
                    if (csrfAccessToken) {
                        originalRequest.headers['X-CSRF-Token'] = csrfAccessToken;
                    }
                    return api(originalRequest);
                }).catch(err => Promise.reject(err));
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                // Inyectamos el CSRF específico de refresco
                const refreshResponse = await api.post('/auth/refresh', {}, {
                    headers: csrfRefreshToken ? { 'X-CSRF-Token': csrfRefreshToken } : {}
                });

                // El backend nos debe devolver el nuevo CSRF token de acceso en el JSON
                if (refreshResponse.data.csrf_access_token) {
                    setCsrfTokens(refreshResponse.data.csrf_access_token, csrfRefreshToken);
                }

                isRefreshing = false;
                processQueue(null);

                if (csrfAccessToken) {
                    originalRequest.headers['X-CSRF-Token'] = csrfAccessToken;
                }

                return api(originalRequest);
                
            } catch (refreshError) {
                isRefreshing = false;
                clearCsrfTokens();
                processQueue(refreshError, null);
                console.warn("La sesión expiró por completo. Limpiando estado.");
                return Promise.reject(refreshError);
            }
        }

        // 🛡️ MANEJO GLOBAL DE ERRORES DEL BACKEND (Subfase 2 del Backend)
           if (error.response && error.response.status >= 500) {
               const refId = error.response.data?.reference_id || error.config.headers['X-Request-ID'] || 'unknown';
               toast.error(`Error de Servidor. Ref: ${refId.substring(0,8)}`, { duration: 6000 });
               // Prevenimos logs rojos en producción
               if (import.meta.env.DEV) console.error(`[API 500] Ref: ${refId}`, error.response.data);
           } else if (!error.response && error.message === 'Network Error') {
               toast.error("Error de conexión. Verifica tu red.");
           }
           
           return Promise.reject(error);
       }
);

export default api;