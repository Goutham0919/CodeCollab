import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  ChevronRightIcon, ChevronDownIcon,
  FolderIcon, FolderOpenIcon,
} from '@heroicons/react/24/outline';
import { fetchProjects } from '../../store/slices/workspaceSlice';
import { resolveLanguage } from '../../utils/language';
import api from '../../services/api';
import clsx from 'clsx';

const LANG_ICONS = {
  js: 'JS', ts: 'TS', py: 'PY', java: 'JV', cpp: 'C+', c: 'C',
  go: 'GO', rs: 'RS', rb: 'RB', php: 'PH', kt: 'KT', cs: 'C#',
  sh: 'SH', html: 'HT', css: 'CS', json: '{}', sql: 'SQ',
};
function fileIcon(name) {
  const ext = name.split('.').pop()?.toLowerCase();
  return LANG_ICONS[ext] || '·';
}

function SpaceNode({ node, depth, onFileSelect }) {
  const [open, setOpen] = useState(false);
  const isFolder = node.type === 'folder';
  const indent = depth * 10 + 52;

  return (
    <div>
      <div
        style={{ paddingLeft: `${indent}px` }}
        onClick={() => isFolder ? setOpen(o => !o) : onFileSelect({ ...node, language: resolveLanguage(node.language, node.name) })}
        className="flex items-center gap-1.5 pr-2 py-0.5 cursor-pointer text-xs text-gray-500 hover:text-gray-200 hover:bg-gray-800 transition-colors select-none"
      >
        {isFolder ? (
          <>
            {open ? <ChevronDownIcon className="w-2.5 h-2.5 shrink-0" /> : <ChevronRightIcon className="w-2.5 h-2.5 shrink-0" />}
            {open ? <FolderOpenIcon className="w-3.5 h-3.5 text-yellow-500 shrink-0" /> : <FolderIcon className="w-3.5 h-3.5 text-yellow-500 shrink-0" />}
          </>
        ) : (
          <>
            <span className="w-2.5 shrink-0" />
            <span className="w-3.5 shrink-0 text-[9px] font-bold text-gray-600 font-mono">{fileIcon(node.name)}</span>
          </>
        )}
        <span className="truncate">{node.name}</span>
      </div>
      {isFolder && open && node.children?.map(child => (
        <SpaceNode key={child.id} node={child} depth={depth + 1} onFileSelect={onFileSelect} />
      ))}
    </div>
  );
}

export default function EditorExplorer({ currentProjectId, onFileSelect }) {
  const dispatch = useDispatch();
  const { list: workspaces, projects } = useSelector(s => s.workspace);

  const [expandedWS,       setExpandedWS]       = useState(new Set());
  const [expandedProjects, setExpandedProjects] = useState(new Set());
  const [projectTrees,     setProjectTrees]     = useState({});

  const toggleWorkspace = (wsId) => {
    setExpandedWS(prev => {
      const next = new Set(prev);
      if (next.has(wsId)) { next.delete(wsId); }
      else {
        next.add(wsId);
        if (!projects[wsId]) dispatch(fetchProjects(wsId));
      }
      return next;
    });
  };

  const toggleProject = (project) => {
    const pid = project.id;
    setExpandedProjects(prev => {
      const next = new Set(prev);
      if (next.has(pid)) {
        next.delete(pid);
      } else {
        next.add(pid);
        if (!projectTrees[pid]) {
          api.get(`/files/${pid}/tree`)
            .then(({ data }) => setProjectTrees(t => ({ ...t, [pid]: data.tree })))
            .catch(() => {});
        }
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-800 shrink-0">
        <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest">Spaces</span>
      </div>

      {/* Spaces tree */}
      <div className="flex-1 overflow-y-auto py-1">
        {workspaces.length === 0 && (
          <p className="text-xs text-gray-600 text-center py-8 px-3">No workspaces found.</p>
        )}
        {workspaces.map(ws => {
          const wsOpen     = expandedWS.has(ws.id);
          const wsProjects = projects[ws.id] || [];

          return (
            <div key={ws.id}>
              {/* Workspace row */}
              <div
                onClick={() => toggleWorkspace(ws.id)}
                className="flex items-center gap-1.5 px-2 py-1.5 cursor-pointer hover:bg-gray-800 transition-colors select-none"
              >
                {wsOpen ? <ChevronDownIcon className="w-3 h-3 text-gray-500 shrink-0" /> : <ChevronRightIcon className="w-3 h-3 text-gray-500 shrink-0" />}
                {wsOpen ? <FolderOpenIcon className="w-3.5 h-3.5 text-brand-400 shrink-0" /> : <FolderIcon className="w-3.5 h-3.5 text-brand-400 shrink-0" />}
                <span className="text-xs font-semibold text-gray-300 truncate flex-1">{ws.name}</span>
              </div>

              {/* Projects */}
              {wsOpen && wsProjects.map(p => {
                const projOpen = expandedProjects.has(p.id);
                const isActive = String(p.id) === String(currentProjectId);
                const tree     = projectTrees[p.id] || [];

                return (
                  <div key={p.id}>
                    {/* Project row */}
                    <div
                      onClick={() => toggleProject(p)}
                      className={clsx(
                        'flex items-center gap-1.5 pl-6 pr-2 py-1 cursor-pointer text-xs transition-colors select-none',
                        isActive ? 'text-gray-100' : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                      )}
                    >
                      {projOpen ? <ChevronDownIcon className="w-2.5 h-2.5 shrink-0 text-gray-500" /> : <ChevronRightIcon className="w-2.5 h-2.5 shrink-0 text-gray-500" />}
                      <FolderIcon className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                      <span className="truncate flex-1">{p.name}</span>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-brand-400 shrink-0" />}
                    </div>

                    {/* Inline file tree */}
                    {projOpen && (
                      <div>
                        {tree.length === 0 && (
                          <p className="text-[10px] text-gray-600 py-1" style={{ paddingLeft: 52 }}>No files yet</p>
                        )}
                        {tree.map(node => (
                          <SpaceNode key={node.id} node={node} depth={0} onFileSelect={onFileSelect} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {wsOpen && wsProjects.length === 0 && (
                <p className="pl-7 py-1 text-xs text-gray-600">No projects yet</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
