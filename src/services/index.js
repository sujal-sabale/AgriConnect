import { apiClient, isBackendConfigured } from './apiClient';

export const authService = {
  isConnected: isBackendConfigured,
  login: (payload) =>
    isBackendConfigured ? apiClient.post('/api/auth/login', payload) : Promise.resolve({ data: payload }),
  register: (payload) =>
    isBackendConfigured ? apiClient.post('/api/auth/register', payload) : Promise.resolve({ data: payload }),
  me: () => apiClient.get('/api/auth/me'),
  updateProfile: (payload) => apiClient.patch('/api/auth/profile', payload),
  changePassword: (payload) => apiClient.post('/api/auth/change-password', payload),
  requestPasswordReset: (email) =>
    isBackendConfigured ? apiClient.post('/api/auth/forgot-password', { email }) : Promise.resolve({ demo: true }),
};

export const communityService = {
  isConnected: isBackendConfigured,
  fetchFeed: (params) => apiClient.get('/api/community/posts', { params }),
  createPost: (payload) => apiClient.post('/api/community/posts', payload),
  updatePost: (id, payload) => apiClient.patch(`/api/community/posts/${id}`, payload),
  deletePost: (id) => apiClient.delete(`/api/community/posts/${id}`),
};

export const networkService = {
  isConnected: isBackendConfigured,
  getNetwork: () => apiClient.get('/api/network'),
  sendRequest: (userId) => apiClient.post(`/api/network/requests/${userId}`),
  respondRequest: (requestId, accept) =>
    apiClient.post(`/api/network/requests/${requestId}`, { accept }),
};

export const messagingService = {
  isConnected: isBackendConfigured,
  socketStatus: isBackendConfigured ? 'socket.io' : 'offline-local',
  getConversations: () => apiClient.get('/api/messages'),
  sendMessage: (recipientId, payload) =>
    apiClient.post(`/api/messages/${recipientId}`, payload),
};

export const marketplaceService = {
  isConnected: isBackendConfigured,
  getProducts: (params) => apiClient.get('/api/marketplace/products', { params }),
  getCropListings: () => apiClient.get('/api/marketplace/crops'),
  getEquipmentRentals: () => apiClient.get('/api/marketplace/rentals'),
  submitOrder: (payload) => apiClient.post('/api/marketplace/orders', payload),
};

const LEGACY_WEATHER_KEY = import.meta.env.VITE_WEATHER_API_KEY || '';

export const weatherService = {
  apiKey: LEGACY_WEATHER_KEY,
  isAvailable: isBackendConfigured || Boolean(LEGACY_WEATHER_KEY),
  currentUrl: 'https://api.openweathermap.org/data/2.5/weather',
  forecastUrl: 'https://api.openweathermap.org/data/2.5/forecast',
  async fetchCurrent({ q, lat, lon } = {}) {
    if (isBackendConfigured) {
      const res = await apiClient.get('/api/weather', {
        params: { q, lat, lon, mode: 'current' },
      });
      return res.data;
    }
    if (!LEGACY_WEATHER_KEY) throw new Error('Weather API unavailable');
    const qs =
      lat !== undefined && lon !== undefined
        ? `lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`
        : `q=${encodeURIComponent(q || 'Pune')}`;
    const res = await fetch(`${this.currentUrl}?${qs}&appid=${LEGACY_WEATHER_KEY}&units=metric`);
    if (!res.ok) throw new Error(`Weather API error (${res.status})`);
    return res.json();
  },
  async fetchForecast(city) {
    if (isBackendConfigured) {
      const res = await apiClient.get('/api/weather', {
        params: { q: city, mode: 'forecast' },
      });
      return res.data;
    }
    if (!LEGACY_WEATHER_KEY) throw new Error('Weather API unavailable');
    const res = await fetch(
      `${this.forecastUrl}?q=${encodeURIComponent(city)}&appid=${LEGACY_WEATHER_KEY}&units=metric`
    );
    if (!res.ok) throw new Error(`Weather forecast error (${res.status})`);
    return res.json();
  },
};

export const marketPriceService = {
  isConnected: true,
  source: 'Agmarknet Live API',
  fetchPrices: (params) => apiClient.get('/api/market-prices', { params }),
};

export const aiService = {
  isConnected: isBackendConfigured || Boolean(import.meta.env.VITE_GEMINI_API_KEY),
  model: import.meta.env.VITE_GEMINI_MODEL || 'gemini-1.5-flash',
  askAssistant: (payload) => apiClient.post('/api/ai/assistant', payload),
};

export const notificationService = {
  isConnected: isBackendConfigured,
  getAll: () => apiClient.get('/api/notifications'),
  markRead: (id) => apiClient.patch(`/api/notifications/${id}/read`),
};

