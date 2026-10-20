import { create } from 'zustand';

const TOKEN_KEY = 'edugrade_access_token';
const USER_KEY = 'edugrade_user';

const getInitialToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
};

const getInitialUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const useAuthStore = create((set) => ({
  token: getInitialToken(),
  user: getInitialUser(),
  isAuthenticated: Boolean(getInitialToken()),
  isInitialized: false,

  setAuth: (token, user) => {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }

      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(USER_KEY);
      }
    } catch (e) {
      console.error('Failed to persist auth state to localStorage', e);
    }

    set({
      token: token || null,
      user: user || null,
      isAuthenticated: Boolean(token),
      isInitialized: true,
    });
  },

  setToken: (token) => {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch (e) {
      console.error('Failed to persist token to localStorage', e);
    }

    set((state) => ({
      token: token || null,
      isAuthenticated: Boolean(token),
    }));
  },

  setUser: (user) => {
    try {
      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(USER_KEY);
      }
    } catch (e) {
      console.error('Failed to persist user to localStorage', e);
    }

    set({
      user: user || null,
    });
  },

  clearAuth: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch (e) {
      console.error('Failed to clear auth storage', e);
    }

    set({
      token: null,
      user: null,
      isAuthenticated: false,
      isInitialized: true,
    });
  },

  setInitialized: (isInitialized) => {
    set({ isInitialized });
  },
}));
