import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import clsx from 'clsx';

import CollaborativeEditor  from '../components/editor/CollaborativeEditor';
import EditorToolbar        from '../components/editor/EditorToolbar';
import EditorExplorer       from '../components/editor/EditorExplorer';
import ExecutionPanel       from '../components/editor/ExecutionPanel';
import WorkspaceChatPanel   from '../components/editor/WorkspaceChatPanel';
import AIChatPanel          from '../components/ai/AIChatPanel';
import BugPanel             from '../components/ai/BugPanel';

import api              from '../services/api';
import { aiService }    from '../services/aiService';
import { resolveLanguage } from '../utils/language';
import {
  setExecutionResult, setExecuting,
  openFile, closeFile,
} from '../store/slices/editorSlice';
import {
  setBugs, setSuggestion, togglePanel,
  addUserMessage, startAssistantMessage, appendToLastMessage, finalizeMessage,
} from '../store/slices/aiSlice';

const PANEL_AI   = 'ai';
const PANEL_BUGS = 'bugs';
const PANEL_OUT  = 'output';

export default function EditorPage() {
  const { fileId }    = useParams();
  const dispatch      = useDispatch();
  const navigate      = useNavigate();
  const editorRef     = useRef(null);

  const { openFiles, collaborators, isExecuting } = useSelector(s => s.editor);
  const { isPanelOpen }                            = useSelector(s => s.ai);
  const { projects }                               = useSelector(s => s.workspace);
  const fileCollaborators = collaborators[fileId] || [];

  const [file,          setFile]         = useState(null);
  const [language,      setLanguage]     = useState('javascript');
  const [activePanel,   setActivePanel]  = useState(PANEL_OUT);
  const [isLoading,     setIsLoading]    = useState(true);
  const [showVersions,  setShowVersions] = useState(false);
  const [versions,      setVersions]     = useState([]);
  const [showExplorer,  setShowExplorer] = useState(false);
  const [workspaceId,   setWorkspaceId]  = useState(null);
  const [aiMinimized,   setAiMinimized]  = useState(false);
  const [chatMinimized, setChatMinimized]= useState(false);

  useEffect(() => {
    if (!fileId) return;
    setIsLoading(true);
    api.get(`/files/file/${fileId}`)
      .then(({ data }) => {
        const f    = data.file;
        const lang = resolveLanguage(f.language, f.name);
        setFile(f);
        setLanguage(lang);
        dispatch(openFile({ id: f.id, name: f.name, language: lang }));
      })
      .catch(() => toast.error('Failed to load file'))
      .finally(() => setIsLoading(false));
  }, [fileId, dispatch]);

  useEffect(() => {
    if (!file?.project_id) return;
    for (const [wsId, projs] of Object.entries(projects)) {
      if (Array.isArray(projs) && projs.some(p => String(p.id) === String(file.project_id))) {
        setWorkspaceId(wsId);
        return;
      }
    }
  }, [file?.project_id, projects]);

  const getCurrentCode = () => {
    const monaco = window._monacoEditorInstance;
    return monaco?.getValue() || file?.content || '';
  };

  const handleCloseTab = useCallback((fid, e) => {
    e.stopPropagation();
    dispatch(closeFile(fid));
    if (String(fid) === String(fileId)) {
      const remaining = openFiles.filter(f => String(f.id) !== String(fid));
      if (remaining.length > 0) {
        navigate(`/editor/${remaining[remaining.length - 1].id}`);
      } else {
        navigate('/dashboard');
      }
    }
  }, [fileId, openFiles, dispatch, navigate]);

  const handleRun = useCallback(async () => {
    const code = getCurrentCode();
    if (!code.trim()) return;
    dispatch(setExecuting(true));
    setActivePanel(PANEL_OUT);
    try {
      const { data } = await api.post('/execute', { language, code });
      dispatch(setExecutionResult(data));
    } catch (err) {
      toast.error('Execution failed: ' + (err.response?.data?.error || err.message));
      dispatch(setExecuting(false));
    }
  }, [language, dispatch]);

  const handleDetectBugs = useCallback(async () => {
    const code = getCurrentCode();
    setActivePanel(PANEL_BUGS);
    try {
      const { data } = await aiService.detectBugs({ code, language });
      dispatch(setBugs(data.issues));
      if (data.issues.length === 0) toast.success('No bugs found!');
      else toast(`Found ${data.issues.length} issue${data.issues.length !== 1 ? 's' : ''}`, { icon: '🐛' });
    } catch { toast.error('Bug detection failed'); }
  }, [language, dispatch]);

  const handleRefactor = useCallback(async () => {
    const code = getCurrentCode();
    const toastId = toast.loading('Refactoring…');
    try {
      const { data } = await aiService.refactor({ code, language });
      dispatch(setSuggestion({ type: 'refactor', ...data }));
      setActivePanel(PANEL_AI);
      toast.success('Refactoring ready in AI panel', { id: toastId });
    } catch { toast.error('Refactoring failed', { id: toastId }); }
  }, [language, dispatch]);

  const handleExplain = useCallback(async () => {
    const code = getCurrentCode();
    if (!code.trim()) return;
    const toastId = toast.loading('Explaining…');
    try {
      const { data } = await aiService.explain({ code, language });
      dispatch(addUserMessage(`Explain this ${language} code`));
      dispatch(startAssistantMessage());
      dispatch(appendToLastMessage(data.explanation));
      dispatch(finalizeMessage());
      if (!isPanelOpen) dispatch(togglePanel());
      toast.success('Explanation ready', { id: toastId });
    } catch { toast.error('Explain failed', { id: toastId }); }
  }, [language, dispatch, isPanelOpen]);

  const handleGenerateDocs = useCallback(async () => {
    const code = getCurrentCode();
    const toastId = toast.loading('Generating docs…');
    try {
      const { data } = await aiService.generateDocs({ code, language });
      dispatch(setSuggestion({ type: 'docs', documentedCode: data.documentedCode }));
      setActivePanel(PANEL_AI);
      toast.success('Documentation generated', { id: toastId });
    } catch { toast.error('Doc generation failed', { id: toastId }); }
  }, [language, dispatch]);

  const handleGenerateTests = useCallback(async () => {
    const code = getCurrentCode();
    const toastId = toast.loading('Generating tests…');
    try {
      const { data } = await aiService.generateTests({ code, language });
      dispatch(setSuggestion({ type: 'tests', tests: data.tests }));
      setActivePanel(PANEL_AI);
      toast.success('Tests generated', { id: toastId });
    } catch { toast.error('Test generation failed', { id: toastId }); }
  }, [language, dispatch]);

  const handleShowVersions = async () => {
    try {
      const { data } = await api.get(`/files/file/${fileId}/versions`);
      setVersions(data.versions);
      setShowVersions(true);
    } catch { toast.error('Failed to load versions'); }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!file) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        File not found.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-editor-bg">

      {/* Toolbar */}
      <EditorToolbar
        language={language}
        onLanguageChange={setLanguage}
        onRun={handleRun}
        onDetectBugs={handleDetectBugs}
        onRefactor={handleRefactor}
        onExplain={handleExplain}
        onGenerateDocs={handleGenerateDocs}
        onGenerateTests={handleGenerateTests}
        isRunning={isExecuting}
        collaborators={fileCollaborators}
        showExplorer={showExplorer}
        onToggleExplorer={() => setShowExplorer(v => !v)}
      />

      {/* Open-file tabs */}
      <div className="flex items-end bg-gray-900 border-b border-gray-800 overflow-x-auto scrollbar-none shrink-0">
        {openFiles.map(f => {
          const isActive = String(f.id) === String(fileId);
          return (
            <div
              key={f.id}
              onClick={() => navigate(`/editor/${f.id}`)}
              className={clsx(
                'group flex items-center gap-1.5 px-3 py-1.5 border-r border-gray-800 cursor-pointer text-xs whitespace-nowrap shrink-0 select-none transition-colors',
                isActive
                  ? 'bg-editor-bg text-gray-200 border-t-2 border-t-brand-500'
                  : 'text-gray-500 hover:bg-gray-800 hover:text-gray-300 border-t-2 border-t-transparent'
              )}
            >
              <span className="font-mono">{languageIcon(f.language)}</span>
              <span>{f.name}</span>
              {f.isDirty && (
                <span className="w-1.5 h-1.5 rounded-full bg-brand-400 shrink-0" title="Unsaved" />
              )}
              <button
                onClick={e => handleCloseTab(f.id, e)}
                className="ml-0.5 w-4 h-4 flex items-center justify-center rounded opacity-0 group-hover:opacity-100 hover:bg-gray-700 hover:text-red-400 transition-all shrink-0"
                title="Close"
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      {/* Main editor area */}
      <div className="flex flex-1 min-h-0">

        {/* Explorer panel: Files + Spaces */}
        {showExplorer && (
          <div className="w-56 bg-gray-900 border-r border-gray-800 shrink-0 flex flex-col overflow-hidden">
            <EditorExplorer
              currentProjectId={file?.project_id}
              onFileSelect={(f) => {
                dispatch(openFile({ id: f.id, name: f.name, language: f.language || 'plaintext' }));
                navigate(`/editor/${f.id}`);
              }}
            />
          </div>
        )}

        {/* Editor column */}
        <div className="flex flex-col flex-1 min-w-0">
          {/* Collaborative Monaco editor */}
          <div className="flex-1 min-h-0">
            <CollaborativeEditor
              fileId={fileId}
              language={language}
              initialContent={file.content || ''}
            />
          </div>

          {/* Bottom panel (Output / Problems) */}
          <div className="border-t border-gray-800">
            <div className="flex items-center bg-gray-900 px-3 border-b border-gray-800">
              {[
                { key: PANEL_OUT,  label: 'Output' },
                { key: PANEL_BUGS, label: 'Problems' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setActivePanel(key)}
                  className={clsx(
                    'px-3 py-1.5 text-xs font-medium border-b-2 transition-colors',
                    activePanel === key
                      ? 'border-brand-500 text-brand-400'
                      : 'border-transparent text-gray-500 hover:text-gray-300'
                  )}
                >
                  {label}
                </button>
              ))}
              <span
                onClick={handleShowVersions}
                className="ml-2 text-[10px] text-gray-600 hover:text-gray-400 cursor-pointer"
                title="Version history"
              >
                v{file.version}
              </span>
            </div>
            <div className="h-40 overflow-auto">
              {activePanel === PANEL_OUT  && <ExecutionPanel />}
              {activePanel === PANEL_BUGS && <BugPanel />}
            </div>
          </div>
        </div>

        {/* Combined right panel: AI Chat + Workspace Chat */}
        {isPanelOpen && (
          <div className="w-80 shrink-0 border-l border-gray-800 flex flex-col overflow-hidden">
            {/* AI Chat section */}
            <div className={clsx('flex flex-col overflow-hidden', aiMinimized ? 'shrink-0' : 'flex-1 min-h-0')}>
              <AIChatPanel
                currentCode={getCurrentCode()}
                language={language}
                projectId={file?.project_id}
                isMinimized={aiMinimized}
                onMinimize={() => setAiMinimized(v => !v)}
                onClose={() => dispatch(togglePanel())}
              />
            </div>

            {/* Workspace Chat section */}
            <div className={clsx('flex flex-col overflow-hidden', chatMinimized ? 'shrink-0' : 'flex-1 min-h-0')}>
              <WorkspaceChatPanel
                workspaceId={workspaceId}
                isMinimized={chatMinimized}
                onMinimize={() => setChatMinimized(v => !v)}
              />
            </div>
          </div>
        )}

        {/* Open panel button */}
        {!isPanelOpen && (
          <button
            onClick={() => dispatch(togglePanel())}
            className="absolute right-4 bottom-48 btn-primary text-xs py-1.5 px-3 z-10 flex items-center gap-1.5"
          >
            ✨ AI & Chat
          </button>
        )}
      </div>

      {/* Version history modal */}
      {showVersions && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg max-h-[70vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
              <h3 className="font-semibold text-gray-100">Version History — {file.name}</h3>
              <button onClick={() => setShowVersions(false)} className="btn-ghost p-1 text-gray-500">✕</button>
            </div>
            <div className="overflow-y-auto divide-y divide-gray-800">
              {versions.length === 0 && (
                <p className="text-gray-600 text-sm text-center py-8">No saved versions yet.</p>
              )}
              {versions.map(v => (
                <div key={v.version} className="flex items-center gap-3 px-5 py-3 hover:bg-gray-800 transition-colors">
                  <div className="w-8 h-8 rounded-full bg-brand-600/20 flex items-center justify-center text-xs font-bold text-brand-400">
                    v{v.version}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-200">{v.message || 'Manual save'}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {v.display_name || v.username} · {new Date(v.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function languageIcon(lang) {
  const icons = {
    javascript: 'JS', typescript: 'TS', python: 'PY', java: 'JV',
    cpp: 'C++', c: 'C', go: 'GO', rust: 'RS', ruby: 'RB',
    php: 'PHP', kotlin: 'KT', csharp: 'C#', bash: 'SH',
    html: 'HT', css: 'CS', json: '{}', sql: 'SQ', yaml: 'YM', markdown: 'MD',
  };
  return icons[lang] || '??';
}
