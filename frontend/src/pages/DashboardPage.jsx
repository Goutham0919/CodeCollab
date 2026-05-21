import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  PlusIcon, FolderIcon, ClockIcon, UsersIcon,
  CodeBracketSquareIcon, SparklesIcon,
} from '@heroicons/react/24/outline';
import { fetchWorkspaces, createWorkspace } from '../store/slices/workspaceSlice';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-100">{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
      </div>
    </div>
  );
}

function WorkspaceCard({ workspace, onClick }) {
  return (
    <button
      onClick={onClick}
      className="card text-left hover:border-brand-700 hover:bg-gray-800/50 transition-all group"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-brand-600 to-purple-600 flex items-center justify-center text-white font-bold text-lg">
          {workspace.name[0].toUpperCase()}
        </div>
        <span className="badge bg-gray-800 text-gray-400 text-xs capitalize">{workspace.role}</span>
      </div>
      <h3 className="font-semibold text-gray-100 group-hover:text-brand-400 transition-colors mb-1">
        {workspace.name}
      </h3>
      {workspace.description && (
        <p className="text-xs text-gray-500 line-clamp-2 mb-3">{workspace.description}</p>
      )}
      <div className="flex items-center gap-1 text-xs text-gray-600">
        <ClockIcon className="w-3 h-3" />
        <span>{formatDistanceToNow(new Date(workspace.updated_at), { addSuffix: true })}</span>
      </div>
    </button>
  );
}

export default function DashboardPage() {
  const dispatch  = useDispatch();
  const navigate  = useNavigate();
  const { user }  = useSelector(s => s.auth);
  const { list, loading } = useSelector(s => s.workspace);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', isPublic: false });
  const [creating, setCreating] = useState(false);

  useEffect(() => { dispatch(fetchWorkspaces()); }, [dispatch]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setCreating(true);
    try {
      const result = await dispatch(createWorkspace(form));
      if (!result.error) {
        toast.success('Workspace created!');
        setShowCreate(false);
        setForm({ name: '', description: '', isPublic: false });
        navigate(`/workspaces/${result.payload.id}`);
      } else {
        toast.error(result.payload || 'Failed to create workspace');
      }
    } finally {
      setCreating(false);
    }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-100">
          {greeting}, {user?.display_name || user?.username} 👋
        </h1>
        <p className="text-gray-500 mt-1">Here's what's happening in your collaborative workspace.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={FolderIcon}            label="Workspaces"  value={list.length}  color="bg-brand-600" />
        <StatCard icon={CodeBracketSquareIcon} label="Projects"    value="—"            color="bg-purple-600" />
        <StatCard icon={UsersIcon}             label="Collaborators" value="—"          color="bg-teal-600" />
        <StatCard icon={SparklesIcon}          label="AI Assists"   value="—"           color="bg-orange-600" />
      </div>

      {/* Workspaces section */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100">Your Workspaces</h2>
        <button
          onClick={() => setShowCreate(true)}
          className="btn-primary flex items-center gap-1.5 text-sm py-2"
        >
          <PlusIcon className="w-4 h-4" /> New Workspace
        </button>
      </div>

      {/* Create workspace modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-semibold text-gray-100 mb-5">Create Workspace</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Workspace Name <span className="text-red-500">*</span>
                </label>
                <input
                  autoFocus
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="My Awesome Project"
                  required
                  className="input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Description</label>
                <textarea
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="What is this workspace for?"
                  rows={3}
                  className="input resize-none"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublic}
                  onChange={e => setForm(f => ({ ...f, isPublic: e.target.checked }))}
                  className="rounded border-gray-600 bg-gray-800 text-brand-500"
                />
                <span className="text-sm text-gray-400">Make workspace public</span>
              </label>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary flex-1">
                  {creating ? 'Creating…' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Workspace grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="card animate-pulse">
              <div className="w-10 h-10 rounded-lg bg-gray-800 mb-3" />
              <div className="h-4 bg-gray-800 rounded w-2/3 mb-2" />
              <div className="h-3 bg-gray-800 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="card text-center py-16">
          <FolderIcon className="w-12 h-12 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400 font-medium">No workspaces yet</p>
          <p className="text-gray-600 text-sm mt-1">Create your first workspace to get started.</p>
          <button onClick={() => setShowCreate(true)} className="btn-primary mt-4 inline-flex items-center gap-1.5">
            <PlusIcon className="w-4 h-4" /> Create Workspace
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map(ws => (
            <WorkspaceCard
              key={ws.id}
              workspace={ws}
              onClick={() => navigate(`/workspaces/${ws.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
