import axios from 'axios';
import type { AxiosError, AxiosResponse } from 'axios';
// 1. Importa el store para usar su método de logout limpio
import { useAuthStore } from '../store/authStore';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const operativeToken = localStorage.getItem('emma_token');
    const tenantToken = localStorage.getItem('emma_tenant_token');
    const centralToken = localStorage.getItem('emma_central_token');

    const token = operativeToken || tenantToken || centralToken;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    console.error('⚠️ Error en request:', error);
    return Promise.reject(error);
  }
);

// Variable para evitar múltiples redirecciones si hay una "tormenta" de peticiones 401 simultáneas
let isRedirectingToLogin = false;

apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,

  (error: AxiosError) => {
    console.error('📡 Error del backend:', {
      status: error.response?.status,
      data: error.response?.data,
    });

    if (error.response?.status === 401) {
      // 2. Evitar bucles si la redirección ya está en proceso
      if (!isRedirectingToLogin) {
        isRedirectingToLogin = true;
        
        console.warn('⚠️ Sesión expirada. Limpiando estado y redirigiendo a login...');
        
        // 3. Usar el logout del store garantiza que TODAS las claves (step, tokens, user) se borren
        useAuthStore.getState().logout();
        
        // 4. Redirección segura
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      }
      return Promise.reject(error);
    }

    if (error.response?.data) {
      const backendData = error.response.data as Record<string, any>;
      if (backendData.message || backendData.error) {
        (error as any).backendMessage = backendData.message || backendData.error;
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;