import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
export const TOKEN_STORAGE_KEY = 'agriconnectToken';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Ignore storage read failure.
  }
  return config;
});

export const isBackendConfigured = Boolean(API_BASE_URL);
