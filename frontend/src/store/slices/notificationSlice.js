import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchNotifications = createAsyncThunk('notification/fetchAll', async () => {
  const { data } = await api.get('/notifications');
  return data.notifications;
});

const notificationSlice = createSlice({
  name: 'notification',
  initialState: { list: [], unreadCount: 0 },
  reducers: {
    pushNotification: (state, { payload }) => {
      state.list.unshift(payload);
      if (!payload.is_read) state.unreadCount += 1;
    },
    markRead: (state, { payload: id }) => {
      const n = state.list.find(n => n.id === id);
      if (n && !n.is_read) { n.is_read = true; state.unreadCount = Math.max(0, state.unreadCount - 1); }
    },
    markAllRead: (state) => {
      state.list.forEach(n => { n.is_read = true; });
      state.unreadCount = 0;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchNotifications.fulfilled, (state, { payload }) => {
      state.list = payload;
      state.unreadCount = payload.filter(n => !n.is_read).length;
    });
  },
});

export const { pushNotification, markRead, markAllRead } = notificationSlice.actions;
export default notificationSlice.reducer;
