import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isSessionProbe = url.includes('/auth/me') || url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isSessionProbe) {
      window.dispatchEvent(new Event('opslog:unauthorized'));
    }

    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  const data = error?.response?.data;
  if (data?.details?.length) {
    return data.details.map((item) => item.message).join(' ');
  }
  return data?.error || fallback;
};

export default api;
