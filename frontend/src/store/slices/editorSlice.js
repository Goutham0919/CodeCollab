import { createSlice } from '@reduxjs/toolkit';

const editorSlice = createSlice({
  name: 'editor',
  initialState: {
    openFiles:      [],   // [{ id, name, language, isDirty }]
    activeFileId:   null,
    collaborators:  {},   // fileId → [{ userId, username, color, cursor }]
    executionResult: null,
    isExecuting:     false,
  },
  reducers: {
    openFile: (state, { payload }) => {
      if (!state.openFiles.find(f => f.id === payload.id)) {
        state.openFiles.push({ id: payload.id, name: payload.name, language: payload.language, isDirty: false });
      }
      state.activeFileId = payload.id;
    },
    closeFile: (state, { payload: fileId }) => {
      state.openFiles = state.openFiles.filter(f => f.id !== fileId);
      if (state.activeFileId === fileId) {
        state.activeFileId = state.openFiles[state.openFiles.length - 1]?.id || null;
      }
    },
    setActiveFile: (state, { payload }) => { state.activeFileId = payload; },
    markDirty: (state, { payload: fileId }) => {
      const f = state.openFiles.find(f => f.id === fileId);
      if (f) f.isDirty = true;
    },
    markClean: (state, { payload: fileId }) => {
      const f = state.openFiles.find(f => f.id === fileId);
      if (f) f.isDirty = false;
    },
    setCollaborators: (state, { payload: { fileId, collaborators } }) => {
      state.collaborators[fileId] = collaborators;
    },
    upsertCollaborator: (state, { payload: { fileId, user } }) => {
      if (!state.collaborators[fileId]) state.collaborators[fileId] = [];
      const idx = state.collaborators[fileId].findIndex(c => c.userId === user.userId);
      if (idx >= 0) state.collaborators[fileId][idx] = { ...state.collaborators[fileId][idx], ...user };
      else state.collaborators[fileId].push(user);
    },
    removeCollaborator: (state, { payload: { fileId, userId } }) => {
      if (state.collaborators[fileId]) {
        state.collaborators[fileId] = state.collaborators[fileId].filter(c => c.userId !== userId);
      }
    },
    setExecutionResult: (state, { payload }) => { state.executionResult = payload; state.isExecuting = false; },
    setExecuting:       (state, { payload }) => { state.isExecuting = payload; },
  },
});

export const {
  openFile, closeFile, setActiveFile, markDirty, markClean,
  setCollaborators, upsertCollaborator, removeCollaborator,
  setExecutionResult, setExecuting,
} = editorSlice.actions;
export default editorSlice.reducer;
