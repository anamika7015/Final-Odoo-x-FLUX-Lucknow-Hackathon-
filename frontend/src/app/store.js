import { configureStore, createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  accessToken: localStorage.getItem('dar_access_token') || null,
  initialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.initialized = true;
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
    clearAuth(state) {
      state.user = null;
      state.accessToken = null;
      state.initialized = true;
      localStorage.removeItem('dar_access_token');
    },
  },
});

export const { setCredentials, setUser, setInitialized, clearAuth } = authSlice.actions;

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
  },
});
