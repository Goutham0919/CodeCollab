import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const checkAuth = createAsyncThunk('auth/checkAuth', async (_, { rejectWithValue }) => {
  const token = localStorage.getItem('accessToken');
  if (!token) return rejectWithValue('No token');
  try {
    const { data } = await api.get('/auth/me');
    return data.user;
  } catch {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    return rejectWithValue('Session expired');
  }
});

export const login = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/auth/login', credentials);
    localStorage.setItem('accessToken',  data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    return data.user;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Login failed');
  }
});

export const register = createAsyncThunk('auth/register', async (payload, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('accessToken',  data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    return data.user;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Registration failed');
  }
});

export const logout = createAsyncThunk('auth/logout', async () => {
  try { await api.post('/auth/logout'); } catch { /* ignore */ }
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, loading: false, error: null, checked: false },
  reducers: {
    clearError: (state) => { state.error = null; },
    setUser:    (state, { payload }) => { state.user = payload; },
  },
  extraReducers: (b) => {
    b
      .addCase(checkAuth.fulfilled, (s, { payload }) => { s.user = payload; s.checked = true; })
      .addCase(checkAuth.rejected,  (s)             => { s.checked = true; })
      .addCase(login.pending,       (s)             => { s.loading = true; s.error = null; })
      .addCase(login.fulfilled,     (s, { payload }) => { s.loading = false; s.user = payload; })
      .addCase(login.rejected,      (s, { payload }) => { s.loading = false; s.error = payload; })
      .addCase(register.pending,    (s)             => { s.loading = true; s.error = null; })
      .addCase(register.fulfilled,  (s, { payload }) => { s.loading = false; s.user = payload; })
      .addCase(register.rejected,   (s, { payload }) => { s.loading = false; s.error = payload; })
      .addCase(logout.fulfilled,    (s)             => { s.user = null; });
  },
});

export const { clearError, setUser } = authSlice.actions;
export default authSlice.reducer;
