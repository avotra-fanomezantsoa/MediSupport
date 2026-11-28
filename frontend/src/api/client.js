import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const session = JSON.parse(localStorage.getItem('session') || 'null');
  if (session?.token) config.headers.Authorization = `Bearer ${session.token}`;
  return config;
});

api.interceptors.response.use(
  (reponse) => reponse,
  (erreur) => {
    const urlConnexion = erreur.config?.url?.includes('/auth/login');
    if (erreur.response?.status === 401 && !urlConnexion) {
      localStorage.removeItem('session');
      window.location.href = '/login';
    }
    return Promise.reject(erreur);
  }
);

export default api;