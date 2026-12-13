import { createContext, useContext, useEffect, useState } from 'react';
import { TOKEN_STORAGE_KEY, isBackendConfigured } from '../services/apiClient';
import { authService } from '../services';

const USER_STORAGE_KEY = 'agriconnectUser';
const AuthContext = createContext(null);

const EMPTY_USER = {
  id: '',
  type: null,
  name: '',
  email: '',
  location: '',
  phone: '',
  shopName: '',
  shopAddress: '',
  shopCategory: '',
  gstNumber: '',
  bio: '',
  expertise: [],
};

function loadStoredUser() {
  try {
    const saved = localStorage.getItem(USER_STORAGE_KEY);
    if (!saved) return EMPTY_USER;
    const parsed = JSON.parse(saved);
    return {
      ...EMPTY_USER,
      ...parsed,
      type: parsed?.type || null,
    };
  } catch {
    return EMPTY_USER;
  }
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(loadStoredUser);

  const persistSession = (user, token) => {
    const safeUser = { ...EMPTY_USER, ...user };
    try {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(safeUser));
      if (token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
      }
    } catch {
      // Ignore storage quota failures.
    }
    setCurrentUser(safeUser);
    return safeUser;
  };

  useEffect(() => {
    if (!isBackendConfigured) return;
    let token = '';
    try {
      token = localStorage.getItem(TOKEN_STORAGE_KEY) || '';
    } catch {
      token = '';
    }
    if (!token) return;

    let cancelled = false;
    authService
      .me()
      .then((res) => {
        if (!cancelled && res?.data?.user) {
          persistSession(res.data.user);
        }
      })
      .catch((err) => {
        if (!cancelled && err?.response?.status === 401) {
          try {
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            localStorage.removeItem(USER_STORAGE_KEY);
          } catch {
            // Ignore cleanup failure.
          }
          setCurrentUser(EMPTY_USER);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (type, email, extra = {}) => {
    const cleanEmail = email.trim();
    if (isBackendConfigured && extra.password) {
      try {
        const res = await authService.login({
          type,
          email: cleanEmail,
          password: extra.password,
        });
        return persistSession(res.data.user, res.data.token);
      } catch (err) {
        const msg =
          err?.response?.data?.error ||
          err?.message ||
          'Unable to sign in. Check credentials and server connection.';
        throw new Error(msg);
      }
    }

    const rawName = extra.name?.trim() || cleanEmail.split('@')[0] || 'User';
    return persistSession({
      type,
      name: rawName,
      email: cleanEmail,
      location: extra.location?.trim() || 'Pune, Maharashtra',
      phone: extra.phone?.trim() || '',
    });
  };

  const register = async ({
    type,
    name,
    email,
    location,
    phone,
    password,
    shopName,
    shopAddress,
    shopCategory,
    gstNumber,
  }) => {
    if (isBackendConfigured && password) {
      try {
        const res = await authService.register({
          type,
          name,
          email,
          location,
          phone,
          password,
          shopName,
          shopAddress,
          shopCategory,
          gstNumber,
        });
        return persistSession(res.data.user, res.data.token);
      } catch (err) {
        const msg =
          err?.response?.data?.error ||
          err?.message ||
          'Unable to create account right now.';
        throw new Error(msg);
      }
    }
    return persistSession({
      type,
      name: name?.trim() || 'User',
      email: email.trim(),
      location: location?.trim() || 'Pune, Maharashtra',
      phone: phone?.trim() || '',
      shopName: type === 'shopkeeper' ? shopName?.trim() || '' : '',
      shopAddress: type === 'shopkeeper' ? shopAddress?.trim() || '' : '',
      shopCategory: type === 'shopkeeper' ? shopCategory?.trim() || '' : '',
      gstNumber: type === 'shopkeeper' ? gstNumber?.trim().toUpperCase() || '' : '',
    });
  };

  const updateSessionUser = (updates) => {
    setCurrentUser((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures.
      }
      return next;
    });

    if (isBackendConfigured) {
      try {
        if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
          authService.updateProfile(updates).catch(() => {});
        }
      } catch {
        // Ignore storage check error.
      }
    }
  };

  const logout = () => {
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage failures.
    }
    setCurrentUser(EMPTY_USER);
  };

  return (
    <AuthContext.Provider
      value={{ currentUser, login, register, updateSessionUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
