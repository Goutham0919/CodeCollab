import { createSlice } from '@reduxjs/toolkit';

const aiSlice = createSlice({
  name: 'ai',
  initialState: {
    chatMessages: [],
    isStreaming:  false,
    bugs:         [],
    suggestion:   null,
    isPanelOpen:  true,
  },
  reducers: {
    addUserMessage: (state, { payload }) => {
      state.chatMessages.push({ role: 'user', content: payload, timestamp: Date.now() });
    },
    startAssistantMessage: (state) => {
      state.isStreaming = true;
      state.chatMessages.push({ role: 'assistant', content: '', timestamp: Date.now() });
    },
    appendToLastMessage: (state, { payload }) => {
      const last = state.chatMessages[state.chatMessages.length - 1];
      if (last?.role === 'assistant') last.content += payload;
    },
    finalizeMessage: (state) => { state.isStreaming = false; },
    setBugs: (state, { payload }) => { state.bugs = payload; },
    setSuggestion: (state, { payload }) => { state.suggestion = payload; },
    togglePanel: (state) => { state.isPanelOpen = !state.isPanelOpen; },
    clearChat: (state) => { state.chatMessages = []; },
  },
});

export const {
  addUserMessage, startAssistantMessage, appendToLastMessage, finalizeMessage,
  setBugs, setSuggestion, togglePanel, clearChat,
} = aiSlice.actions;
export default aiSlice.reducer;
