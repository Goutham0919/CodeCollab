import React from 'react';
import { useSelector } from 'react-redux';
import {
  PlayIcon, BugAntIcon, DocumentTextIcon, BeakerIcon,
  ArrowPathIcon, SparklesIcon, FolderOpenIcon,
} from '@heroicons/react/24/outline';
import clsx from 'clsx';

const LANGUAGES = [
  'javascript', 'typescript', 'python', 'java', 'cpp', 'c',
  'go', 'rust', 'ruby', 'php', 'kotlin', 'csharp', 'bash',
  'html', 'css', 'json', 'sql', 'yaml', 'markdown',
];

export default function EditorToolbar({
  language, onLanguageChange, onRun, onDetectBugs, onRefactor,
  onGenerateDocs, onGenerateTests, onExplain, isRunning, collaborators = [],
  showExplorer, onToggleExplorer,
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-gray-900 border-b border-gray-800 shrink-0">
      {/* Explorer toggle */}
      <button
        onClick={onToggleExplorer}
        title="Toggle file explorer"
        className={clsx('btn-ghost p-1.5', showExplorer && 'text-brand-400 bg-gray-800')}
      >
        <FolderOpenIcon className="w-4 h-4" />
      </button>

      <div className="h-4 w-px bg-gray-700" />

      {/* Language selector */}
      <select
        value={language}
        onChange={e => onLanguageChange?.(e.target.value)}
        className="text-xs bg-gray-800 border border-gray-700 text-gray-300 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-brand-500"
      >
        {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
      </select>

      <div className="h-4 w-px bg-gray-700 mx-1" />

      {/* Run */}
      <button
        onClick={onRun}
        disabled={isRunning}
        className="flex items-center gap-1.5 btn-primary text-xs py-1.5 px-3"
        title="Run code (Ctrl+Enter)"
      >
        {isRunning
          ? <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
          : <PlayIcon className="w-3.5 h-3.5" />}
        {isRunning ? 'Running…' : 'Run'}
      </button>

      <div className="h-4 w-px bg-gray-700 mx-1" />

      {/* AI Actions */}
      <button onClick={onDetectBugs}    className="btn-ghost text-xs flex items-center gap-1" title="Detect Bugs (AI)">
        <BugAntIcon className="w-3.5 h-3.5 text-red-400" /> Bugs
      </button>
      <button onClick={onRefactor}      className="btn-ghost text-xs flex items-center gap-1" title="Refactor (AI)">
        <ArrowPathIcon className="w-3.5 h-3.5 text-yellow-400" /> Refactor
      </button>
      <button onClick={onExplain}       className="btn-ghost text-xs flex items-center gap-1" title="Explain (AI)">
        <SparklesIcon className="w-3.5 h-3.5 text-purple-400" /> Explain
      </button>
      <button onClick={onGenerateDocs}  className="btn-ghost text-xs flex items-center gap-1" title="Generate Docs (AI)">
        <DocumentTextIcon className="w-3.5 h-3.5 text-blue-400" /> Docs
      </button>
      <button onClick={onGenerateTests} className="btn-ghost text-xs flex items-center gap-1" title="Generate Tests (AI)">
        <BeakerIcon className="w-3.5 h-3.5 text-green-400" /> Tests
      </button>

      {/* Collaborators */}
      {collaborators.length > 0 && (
        <div className="ml-auto flex items-center gap-1">
          <span className="text-xs text-gray-500 mr-1">{collaborators.length} online</span>
          <div className="flex -space-x-2">
            {collaborators.slice(0, 5).map((c) => (
              <div
                key={c.userId}
                className="w-6 h-6 rounded-full border-2 border-gray-900 flex items-center justify-center text-[10px] font-bold"
                style={{ backgroundColor: c.color, borderColor: c.color + '33' }}
                title={c.username}
              >
                {c.username?.[0]?.toUpperCase()}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
