import React, { useState, useCallback } from 'react';
import {
  FolderIcon, FolderOpenIcon, DocumentIcon,
  PlusIcon, TrashIcon, ChevronRightIcon, ChevronDownIcon,
} from '@heroicons/react/24/outline';
import clsx from 'clsx';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { languageFromFilename } from '../../utils/language';

const LANGUAGE_ICONS = {
  js: '🟨', ts: '🔷', py: '🐍', java: '☕', cpp: '⚙️',
  html: '🌐', css: '🎨', json: '📋', md: '📝',
};

function getExt(name) { return name.split('.').pop()?.toLowerCase(); }
function getLangIcon(name) { return LANGUAGE_ICONS[getExt(name)] || '📄'; }


function TreeNode({ node, depth, onSelect, selectedId, onRefresh, projectId }) {
  const [open, setOpen] = useState(depth < 2);
  const isFolder = node.type === 'folder';

  const handleSelect = () => {
    if (isFolder) setOpen(o => !o);
    else onSelect(node);
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (!confirm(`Delete "${node.name}"?`)) return;
    try {
      await api.delete(`/files/file/${node.id}`);
      toast.success(`Deleted ${node.name}`);
      onRefresh();
    } catch { toast.error('Delete failed'); }
  };

  return (
    <div>
      <div
        className={clsx(
          'group flex items-center gap-1.5 px-2 py-1 cursor-pointer rounded text-sm hover:bg-gray-800 transition-colors',
          selectedId === node.id && 'bg-gray-800 text-gray-100',
          selectedId !== node.id && 'text-gray-400'
        )}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        onClick={handleSelect}
      >
        {isFolder
          ? (open
            ? <ChevronDownIcon  className="w-3 h-3 shrink-0" />
            : <ChevronRightIcon className="w-3 h-3 shrink-0" />)
          : <span className="w-3 h-3 shrink-0" />}

        {isFolder
          ? (open
            ? <FolderOpenIcon className="w-4 h-4 text-yellow-500 shrink-0" />
            : <FolderIcon     className="w-4 h-4 text-yellow-500 shrink-0" />)
          : <span className="w-4 shrink-0 text-center text-xs">{getLangIcon(node.name)}</span>}

        <span className="truncate flex-1">{node.name}</span>

        <button
          onClick={handleDelete}
          className="opacity-0 group-hover:opacity-100 p-0.5 text-gray-600 hover:text-red-400 transition-all"
        >
          <TrashIcon className="w-3 h-3" />
        </button>
      </div>

      {isFolder && open && node.children?.map(child => (
        <TreeNode
          key={child.id}
          node={child}
          depth={depth + 1}
          onSelect={onSelect}
          selectedId={selectedId}
          onRefresh={onRefresh}
          projectId={projectId}
        />
      ))}
    </div>
  );
}

export default function FileTree({ tree, projectId, onFileSelect, onRefresh }) {
  const [selectedId, setSelectedId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  const handleSelect = useCallback((file) => {
    setSelectedId(file.id);
    onFileSelect?.(file);
  }, [onFileSelect]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    try {
      await api.post('/files', {
        projectId,
        name:     newFileName.trim(),
        type:     'file',
        content:  '',
        language: languageFromFilename(newFileName),
      });
      setNewFileName('');
      setShowCreate(false);
      toast.success(`Created ${newFileName}`);
      onRefresh?.();
    } catch { toast.error('Failed to create file'); }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Files</span>
        <button
          onClick={() => setShowCreate(s => !s)}
          className="btn-ghost p-1"
          title="New file"
        >
          <PlusIcon className="w-4 h-4" />
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="px-3 py-2 border-b border-gray-800">
          <input
            autoFocus
            value={newFileName}
            onChange={e => setNewFileName(e.target.value)}
            placeholder="filename.js"
            className="input text-xs py-1"
            onKeyDown={e => e.key === 'Escape' && setShowCreate(false)}
          />
        </form>
      )}

      <div className="flex-1 overflow-y-auto py-1">
        {tree.map(node => (
          <TreeNode
            key={node.id}
            node={node}
            depth={0}
            onSelect={handleSelect}
            selectedId={selectedId}
            onRefresh={onRefresh}
            projectId={projectId}
          />
        ))}
        {tree.length === 0 && (
          <p className="text-gray-600 text-xs text-center py-6 px-3">
            No files yet. Create one to get started.
          </p>
        )}
      </div>
    </div>
  );
}
