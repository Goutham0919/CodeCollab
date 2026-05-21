import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchWorkspaces = createAsyncThunk('workspace/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/workspaces');
    return data.workspaces;
  } catch (err) { return rejectWithValue(err.response?.data?.error); }
});

export const createWorkspace = createAsyncThunk('workspace/create', async (payload, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/workspaces', payload);
    return data.workspace;
  } catch (err) { return rejectWithValue(err.response?.data?.error); }
});

export const fetchProjects = createAsyncThunk('workspace/fetchProjects', async (workspaceId, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/projects', { params: { workspaceId } });
    return { workspaceId, projects: data.projects };
  } catch (err) { return rejectWithValue(err.response?.data?.error); }
});

export const createProject = createAsyncThunk('workspace/createProject', async (payload, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/projects', payload);
    return data.project;
  } catch (err) { return rejectWithValue(err.response?.data?.error); }
});

const workspaceSlice = createSlice({
  name: 'workspace',
  initialState: {
    list:        [],
    current:     null,
    projects:    {},
    fileTree:    {},
    loading:     false,
    error:       null,
  },
  reducers: {
    setCurrent: (state, { payload }) => { state.current = payload; },
    setFileTree:(state, { payload }) => { state.fileTree[payload.projectId] = payload.tree; },
    addFile:    (state, { payload }) => {
      const tree = state.fileTree[payload.project_id];
      if (tree) tree.push(payload);
    },
  },
  extraReducers: (b) => {
    b
      .addCase(fetchWorkspaces.pending,   (s)             => { s.loading = true; })
      .addCase(fetchWorkspaces.fulfilled, (s, { payload }) => { s.loading = false; s.list = payload; })
      .addCase(fetchWorkspaces.rejected,  (s, { payload }) => { s.loading = false; s.error = payload; })
      .addCase(createWorkspace.fulfilled, (s, { payload }) => { s.list.unshift(payload); })
      .addCase(fetchProjects.fulfilled,   (s, { payload }) => { s.projects[payload.workspaceId] = payload.projects; })
      .addCase(createProject.fulfilled,   (s, { payload }) => {
        const list = s.projects[payload.workspace_id];
        if (list) list.unshift(payload);
      });
  },
});

export const { setCurrent, setFileTree, addFile } = workspaceSlice.actions;
export default workspaceSlice.reducer;
