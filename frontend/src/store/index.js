import { configureStore } from '@reduxjs/toolkit';
import authReducer         from './slices/authSlice';
import workspaceReducer    from './slices/workspaceSlice';
import editorReducer       from './slices/editorSlice';
import notificationReducer from './slices/notificationSlice';
import aiReducer           from './slices/aiSlice';

export const store = configureStore({
  reducer: {
    auth:         authReducer,
    workspace:    workspaceReducer,
    editor:       editorReducer,
    notification: notificationReducer,
    ai:           aiReducer,
  },
  middleware: (getDefault) =>
    getDefault({ serializableCheck: { ignoredActions: ['editor/setMonacoInstance'] } }),
});
