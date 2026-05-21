import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  PlusIcon, UsersIcon, LinkIcon, FolderIcon,
  ClockIcon, ChevronRightIcon, ChatBubbleLeftIcon,
} from '@heroicons/react/24/outline';
import { fetchProjects, createProject, setFileTree } from '../store/slices/workspaceSlice';
import { openFile } from '../store/slices/editorSlice';
import FileTree   from '../components/workspace/FileTree';
import api        from '../services/api';
import toast      from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import clsx from 'clsx';
import { resolveLanguage } from '../utils/language';

const LANGUAGES = [
  'javascript','typescript','python','java','cpp','c',
  'go','rust','ruby','php','kotlin','csharp','bash',
  'html','css','json','sql',
];

const TABS = [
  { key: 'files',    icon: FolderIcon,         label: 'Files' },
  { key: 'activity', icon: ClockIcon,           label: 'Activity' },
  { key: 'members',  icon: UsersIcon,           label: 'Members' },
  { key: 'invite',   icon: LinkIcon,            label: 'Invite' },
  { key: 'chat',     icon: ChatBubbleLeftIcon,  label: 'Chat' },
];

export default function WorkspacePage() {
  const { id }    = useParams();
  const dispatch  = useDispatch();
  const navigate  = useNavigate();
  const { projects, fileTree } = useSelector(s => s.workspace);

  const [workspace,         setWorkspace]         = useState(null);
  const [members,           setMembers]           = useState([]);
  const [activity,          setActivity]          = useState([]);
  const [selectedProject,   setSelectedProject]   = useState(null);
  const [activeTab,         setActiveTab]         = useState('files');
  const [chatMessages,      setChatMessages]      = useState([]);
  const [chatInput,         setChatInput]         = useState('');
  const [inviteEmail,       setInviteEmail]       = useState('');
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [projectForm,       setProjectForm]       = useState({ name: '', description: '', language: 'javascript' });

  useEffect(() => {
    Promise.allSettled([
      api.get(`/workspaces/${id}`),
      api.get(`/workspaces/${id}/members`),
      api.get(`/workspaces/${id}/activity`),
      api.get(`/chat/${id}`),
    ]).then(([wsRes, membersRes, activityRes, chatRes]) => {
      if (wsRes.status === 'fulfilled') setWorkspace(wsRes.value.data.workspace);
      else toast.error('Failed to load workspace');
      if (membersRes.status === 'fulfilled') setMembers(membersRes.value.data.members || []);
      if (activityRes.status === 'fulfilled') setActivity(activityRes.value.data.activities || []);
      if (chatRes.status === 'fulfilled') setChatMessages(chatRes.value.data.messages || []);
    });
    dispatch(fetchProjects(id));
  }, [id, dispatch]);

  useEffect(() => {
    if (!selectedProject) return;
    api.get(`/files/${selectedProject.id}/tree`)
      .then(({ data }) => dispatch(setFileTree({ projectId: selectedProject.id, tree: data.tree })))
      .catch(() => {});
  }, [selectedProject, dispatch]);

  const handleFileSelect = useCallback((file) => {
    const lang = resolveLanguage(file.language, file.name);
    dispatch(openFile({ id: file.id, name: file.name, language: lang }));
    navigate(`/editor/${file.id}`);
  }, [dispatch, navigate]);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    const result = await dispatch(createProject({ ...projectForm, workspaceId: id }));
    if (!result.error) {
      toast.success('Project created!');
      setShowCreateProject(false);
      setSelectedProject(result.payload);
    } else {
      toast.error('Failed to create project');
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post(`/workspaces/${id}/invite`, { email: inviteEmail, role: 'editor' });
      await navigator.clipboard.writeText(data.inviteLink);
      toast.success('Invite link copied to clipboard!');
      setInviteEmail('');
    } catch { toast.error('Failed to send invite'); }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    try {
      const { data } = await api.post(`/chat/${id}`, { content: chatInput, messageType: 'text' });
      setChatMessages(m => [...m, data.message]);
      setChatInput('');
    } catch { toast.error('Failed to send message'); }
  };

  const projectList  = projects[id] || [];
  const currentTree  = selectedProject ? (fileTree[selectedProject.id] || []) : [];

  if (!workspace) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">

      {/* Workspace header + tab bar */}
      <div className="px-6 py-4 bg-gray-900 border-b border-gray-800 shrink-0">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-100">{workspace.name}</h1>
            {workspace.description && (
              <p className="text-sm text-gray-500 mt-0.5">{workspace.description}</p>
            )}
          </div>
          <div className="flex -space-x-2">
            {members.slice(0, 4).map(m => (
              <div
                key={m.id}
                className="w-7 h-7 rounded-full bg-brand-600 border-2 border-gray-900 flex items-center justify-center text-xs font-bold text-white"
                title={m.username}
              >
                {m.username[0].toUpperCase()}
              </div>
            ))}
            {members.length > 4 && (
              <div className="w-7 h-7 rounded-full bg-gray-700 border-2 border-gray-900 flex items-center justify-center text-[10px] text-gray-300">
                +{members.length - 4}
              </div>
            )}
          </div>
        </div>

        {/* Section tabs */}
        <div className="flex gap-1 mt-4">
          {TABS.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={clsx(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors',
                activeTab === key
                  ? 'bg-brand-600/20 text-brand-300 ring-1 ring-brand-600/40'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800'
              )}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-hidden">

        {/* ── Files ── */}
        {activeTab === 'files' && (
          <div className="flex h-full">
            {/* Projects panel */}
            <div className="w-56 bg-gray-900 border-r border-gray-800 flex flex-col shrink-0">
              <div className="p-3 border-b border-gray-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Projects</span>
                  <button onClick={() => setShowCreateProject(true)} className="btn-ghost p-1" title="New project">
                    <PlusIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-0.5">
                  {projectList.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedProject(p)}
                      className={clsx(
                        'w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm text-left transition-colors',
                        selectedProject?.id === p.id
                          ? 'bg-gray-800 text-gray-100'
                          : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                      )}
                    >
                      <FolderIcon className="w-4 h-4 shrink-0 text-yellow-500" />
                      <span className="truncate">{p.name}</span>
                      <ChevronRightIcon className="w-3 h-3 ml-auto shrink-0" />
                    </button>
                  ))}
                  {projectList.length === 0 && (
                    <p className="text-xs text-gray-600 px-2 py-2">No projects yet</p>
                  )}
                </div>
              </div>
            </div>

            {/* File tree */}
            {selectedProject ? (
              <div className="flex-1 overflow-hidden">
                <FileTree
                  tree={currentTree}
                  projectId={selectedProject.id}
                  onFileSelect={handleFileSelect}
                  onRefresh={() =>
                    api.get(`/files/${selectedProject.id}/tree`)
                      .then(({ data }) => dispatch(setFileTree({ projectId: selectedProject.id, tree: data.tree })))
                  }
                />
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <p className="text-xs text-gray-600 text-center px-4">Select a project to view its files</p>
              </div>
            )}
          </div>
        )}

        {/* ── Activity ── */}
        {activeTab === 'activity' && (
          <div className="overflow-auto h-full p-6">
            <div className="max-w-2xl space-y-3">
              <h2 className="text-sm font-semibold text-gray-400 mb-4">Recent Activity</h2>
              {activity.length === 0 && <p className="text-gray-600 text-sm">No activity yet.</p>}
              {activity.map((a) => (
                <div key={a.id} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-gray-800 flex items-center justify-center text-xs font-bold text-gray-400 shrink-0">
                    {a.username?.[0]?.toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm text-gray-300">
                      <span className="font-medium text-gray-100">{a.display_name || a.username}</span>
                      {' '}{a.action.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Members ── */}
        {activeTab === 'members' && (
          <div className="overflow-auto h-full p-6">
            <div className="max-w-2xl">
              <h2 className="text-sm font-semibold text-gray-400 mb-4">{members.length} Members</h2>
              <div className="space-y-2">
                {members.map(m => (
                  <div key={m.id} className="card flex items-center gap-3 py-3">
                    <div className="w-9 h-9 rounded-full bg-brand-600 flex items-center justify-center font-bold text-white">
                      {m.username[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-100">{m.display_name || m.username}</p>
                      <p className="text-xs text-gray-500">@{m.username}</p>
                    </div>
                    <span className="badge bg-gray-800 text-gray-400 capitalize">{m.role}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Invite ── */}
        {activeTab === 'invite' && (
          <div className="overflow-auto h-full p-6">
            <div className="max-w-md">
              <h2 className="text-sm font-semibold text-gray-400 mb-4">Invite Collaborators</h2>
              <form onSubmit={handleInvite} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={e => setInviteEmail(e.target.value)}
                    placeholder="colleague@example.com"
                    required
                    className="input"
                  />
                </div>
                <button type="submit" className="btn-primary flex items-center gap-2">
                  <LinkIcon className="w-4 h-4" /> Generate Invite Link
                </button>
                <p className="text-xs text-gray-600">
                  The invite link will be valid for 7 days and copied to your clipboard.
                </p>
              </form>
            </div>
          </div>
        )}

        {/* ── Chat ── */}
        {activeTab === 'chat' && (
          <div className="flex flex-col h-full p-6">
            <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-2">
              {chatMessages.length === 0 && (
                <p className="text-gray-600 text-sm text-center py-8">
                  No messages yet. Start the conversation!
                </p>
              )}
              {chatMessages.map(msg => (
                <div key={msg.id} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-brand-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
                    {(msg.username || 'U')[0].toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-medium text-gray-200">
                        {msg.display_name || msg.username}
                      </span>
                      <span className="text-[10px] text-gray-600">
                        {formatDistanceToNow(new Date(msg.created_at), { addSuffix: true })}
                      </span>
                    </div>
                    <p className={clsx(
                      'text-sm mt-0.5',
                      msg.message_type === 'code'
                        ? 'font-mono bg-gray-800 px-2 py-1 rounded text-green-400'
                        : 'text-gray-300'
                    )}>
                      {msg.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} className="flex gap-2 shrink-0">
              <input
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                placeholder="Send a message…"
                className="input flex-1"
              />
              <button type="submit" className="btn-primary px-4">Send</button>
            </form>
          </div>
        )}

      </div>

      {/* Create Project Modal */}
      {showCreateProject && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-100 mb-5">New Project</h3>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Project Name *</label>
                <input
                  autoFocus
                  value={projectForm.name}
                  onChange={e => setProjectForm(f => ({ ...f, name: e.target.value }))}
                  required
                  placeholder="My Project"
                  className="input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Description</label>
                <textarea
                  value={projectForm.description}
                  onChange={e => setProjectForm(f => ({ ...f, description: e.target.value }))}
                  rows={2}
                  placeholder="Project description…"
                  className="input resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Primary Language</label>
                <select
                  value={projectForm.language}
                  onChange={e => setProjectForm(f => ({ ...f, language: e.target.value }))}
                  className="input"
                >
                  {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setShowCreateProject(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
