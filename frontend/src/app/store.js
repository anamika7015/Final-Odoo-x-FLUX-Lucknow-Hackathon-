import { configureStore, createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  accessToken: localStorage.getItem('dar_access_token') || null,
  initialized: false,
  bootstrapError: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.initialized = true;
      state.bootstrapError = false;
      if (action.payload.accessToken) {
        localStorage.setItem('dar_access_token', action.payload.accessToken);
      }
    },
    setUser(state, action) {
      state.user = action.payload;
      state.initialized = true;
    },
    setInitialized(state, action) {
      state.initialized = action.payload;
    },
    setBootstrapError(state, action) {
      state.bootstrapError = action.payload;
      state.initialized = true;
    },
    clearAuth(state) {
      state.user = null;
      state.accessToken = null;
      state.initialized = true;
      state.bootstrapError = false;
      localStorage.removeItem('dar_access_token');
    },
  },
});

export const { setCredentials, setUser, setInitialized, setBootstrapError, clearAuth } = authSlice.actions;

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
  },
});
