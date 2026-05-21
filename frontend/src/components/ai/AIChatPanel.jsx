import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  SparklesIcon, PaperAirplaneIcon, TrashIcon, XMarkIcon,
  DocumentPlusIcon, CodeBracketIcon, ArrowDownTrayIcon,
  ChevronUpIcon, ChevronDownIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { aiService } from '../../services/aiService';
import api from '../../services/api';
import {
  addUserMessage, startAssistantMessage, appendToLastMessage,
  finalizeMessage, clearChat,
} from '../../store/slices/aiSlice';

function extractLastCodeBlock(text) {
  const matches = [...text.matchAll(/```(\w+)?\n([\s\S]*?)```/g)];
  if (!matches.length) return null;
  const last = matches[matches.length - 1];
  return { language: last[1] || 'javascript', code: last[2].trim() };
}

function CodeBlock({ inline, children, language, onApply, onCreateFile }) {
  const code = String(children).trim();
  if (inline) {
    return <code className="bg-gray-700 px-1 rounded text-xs font-mono">{children}</code>;
  }
  return (
    <div className="relative my-2 rounded overflow-hidden border border-gray-700">
      <div className="flex items-center justify-between bg-gray-800 px-3 py-1">
        <span className="text-[10px] text-gray-400 font-mono">{language || 'code'}</span>
        <div className="flex gap-1">
          <button
            onClick={() => onApply?.(code, language)}
            className="flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 px-1.5 py-0.5 rounded hover:bg-gray-700 transition-colors"
            title="Apply to current editor"
          >
            <ArrowDownTrayIcon className="w-3 h-3" /> Apply
          </button>
          <button
            onClick={() => onCreateFile?.(code, language)}
            className="flex items-center gap-1 text-[10px] text-green-400 hover:text-green-300 px-1.5 py-0.5 rounded hover:bg-gray-700 transition-colors"
            title="Create new file with this code"
          >
            <DocumentPlusIcon className="w-3 h-3" /> New File
          </button>
        </div>
      </div>
      <pre className="bg-gray-950 p-3 overflow-x-auto text-xs font-mono text-gray-200 m-0">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function AIChatPanel({ currentCode, language, onClose, projectId, isMinimized, onMinimize }) {
  const dispatch    = useDispatch();
  const { chatMessages, isStreaming } = useSelector(s => s.ai);
  const [input,    setInput]    = useState('');
  const [agentPrompt, setAgentPrompt] = useState('');
  const [showAgent, setShowAgent] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleApplyToEditor = useCallback((code) => {
    const editor = window._monacoEditorInstance;
    if (!editor) { toast.error('No editor open'); return; }
    editor.setValue(code);
    toast.success('Applied to editor');
  }, []);

  const handleCreateFile = useCallback(async (code, lang) => {
    if (!projectId) { toast.error('No project context — open a file first'); return; }
    const ext = { javascript: 'js', typescript: 'ts', python: 'py', java: 'java', cpp: 'cpp',
                  c: 'c', go: 'go', rust: 'rs', ruby: 'rb', php: 'php', kotlin: 'kt',
                  csharp: 'cs', bash: 'sh' }[lang] || 'txt';
    const name = `generated_${Date.now()}.${ext}`;
    const toastId = toast.loading('Creating file…');
    try {
      const { data } = await api.post('/files', { name, projectId, content: code, language: lang });
      toast.success(`Created ${data.file.name}`, { id: toastId });
      window.location.href = `/editor/${data.file.id}`;
    } catch (err) {
      toast.error('Failed to create file: ' + (err.response?.data?.error || err.message), { id: toastId });
    }
  }, [projectId]);

  async function handleSend(e) {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    const userMsg = input.trim();
    setInput('');
    dispatch(addUserMessage(userMsg));
    dispatch(startAssistantMessage());

    try {
      const messages = [
        ...chatMessages.map(m => ({ role: m.role, content: m.content })),
        { role: 'user', content: userMsg },
      ];
      for await (const chunk of aiService.chatStream(messages, currentCode)) {
        dispatch(appendToLastMessage(chunk));
      }
    } catch (err) {
      dispatch(appendToLastMessage(`\n\n*Error: ${err.message}*`));
    } finally {
      dispatch(finalizeMessage());
    }
  }

  async function handleAgentGenerate(e) {
    e.preventDefault();
    if (!agentPrompt.trim() || isCreating) return;
    setIsCreating(true);

    const savedPrompt = agentPrompt;
    setAgentPrompt('');

    dispatch(addUserMessage(`Generate: ${savedPrompt}`));
    dispatch(startAssistantMessage());
    dispatch(appendToLastMessage('⏳ Generating complete file…\n\n'));

    const toastId = toast.loading('AI writing full file…');
    try {
      let result = null;
      let codeBuffer = '';

      for await (const event of aiService.agentStream({
        prompt: savedPrompt,
        language: language || 'javascript',
      })) {
        if (event.type === 'chunk') {
          codeBuffer += event.text;
          dispatch(appendToLastMessage(event.text));
        } else if (event.type === 'done') {
          result = event.result;
        }
      }

      if (result) {
        dispatch(finalizeMessage());
        dispatch(startAssistantMessage());
        dispatch(appendToLastMessage(
          `✅ **${result.filename}** — ${result.description || ''}\n\n` +
          `\`\`\`${result.language}\n${result.code}\n\`\`\``
        ));
        dispatch(finalizeMessage());
        toast.success(`Generated: ${result.filename}`, { id: toastId });
      } else {
        dispatch(finalizeMessage());
        toast.error('Agent returned no result', { id: toastId });
      }
    } catch (err) {
      dispatch(appendToLastMessage(`\n\n*Error: ${err.message}*`));
      dispatch(finalizeMessage());
      toast.error('Agent failed: ' + err.message, { id: toastId });
    } finally {
      setIsCreating(false);
    }
  }

  const makeComponents = (onApply, onCreateFile) => ({
    code: ({ node, inline, className, children, ...props }) => {
      const lang = (className || '').replace('language-', '');
      return (
        <CodeBlock
          inline={inline}
          language={lang}
          onApply={onApply}
          onCreateFile={onCreateFile}
        >
          {children}
        </CodeBlock>
      );
    },
  });

  return (
    <div className="flex flex-col h-full bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-2">
          <SparklesIcon className="w-3.5 h-3.5 text-brand-400" />
          <span className="text-xs font-semibold text-gray-300">AI Assistant</span>
          {language && <span className="badge bg-gray-800 text-gray-400 text-[10px]">{language}</span>}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowAgent(v => !v)}
            className={`btn-ghost p-1 ${showAgent ? 'text-brand-400' : ''}`}
            title="AI Agent: Generate files"
          >
            <CodeBracketIcon className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => dispatch(clearChat())} className="btn-ghost p-1" title="Clear chat">
            <TrashIcon className="w-3.5 h-3.5" />
          </button>
          {onMinimize && (
            <button onClick={onMinimize} className="btn-ghost p-1" title={isMinimized ? 'Expand' : 'Minimize'}>
              {isMinimized ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronUpIcon className="w-3.5 h-3.5" />}
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="btn-ghost p-1" title="Close panels">
              <XMarkIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Body — hidden when minimized */}
      {isMinimized ? null : <>

      {/* Agent panel */}
      {showAgent && (
        <form onSubmit={handleAgentGenerate} className="px-3 py-2 border-b border-gray-800 bg-gray-800/50 shrink-0">
          <p className="text-[10px] text-brand-400 font-semibold mb-1.5">AI AGENT — Generate & Create File</p>
          <div className="flex gap-2">
            <input
              value={agentPrompt}
              onChange={e => setAgentPrompt(e.target.value)}
              placeholder="e.g. Create a REST API client for /users endpoint"
              disabled={isCreating}
              className="flex-1 input text-xs py-1.5"
            />
            <button
              type="submit"
              disabled={!agentPrompt.trim() || isCreating}
              className="btn-primary text-xs px-3 shrink-0 flex items-center gap-1"
            >
              <DocumentPlusIcon className="w-3.5 h-3.5" />
              {isCreating ? 'Generating…' : 'Generate'}
            </button>
          </div>
        </form>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {chatMessages.length === 0 && (
          <div className="text-center text-gray-600 text-sm pt-8">
            <SparklesIcon className="w-8 h-8 mx-auto mb-2 text-gray-700" />
            <p>Ask me anything about your code.</p>
            <p className="mt-1 text-xs">Code blocks include <strong className="text-gray-500">Apply</strong> and <strong className="text-gray-500">New File</strong> buttons.</p>
          </div>
        )}
        {chatMessages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'assistant' && (
              <div className="w-6 h-6 rounded-full bg-brand-600 flex items-center justify-center mr-2 mt-0.5 shrink-0">
                <SparklesIcon className="w-3.5 h-3.5 text-white" />
              </div>
            )}
            <div
              className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${
                msg.role === 'user'
                  ? 'bg-brand-600 text-white'
                  : 'bg-gray-800 text-gray-200'
              }`}
            >
              {msg.role === 'assistant'
                ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={makeComponents(handleApplyToEditor, handleCreateFile)}
                  >
                    {msg.content}
                  </ReactMarkdown>
                )
                : <p>{msg.content}</p>}
              {i === chatMessages.length - 1 && isStreaming && msg.role === 'assistant' && (
                <span className="inline-block w-1.5 h-4 bg-brand-400 ml-0.5 animate-pulse-slow" />
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Chat input */}
      <form onSubmit={handleSend} className="p-3 border-t border-gray-800 shrink-0">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); } }}
            placeholder="Ask about your code… (Enter to send)"
            disabled={isStreaming}
            rows={2}
            className="flex-1 input text-sm resize-none min-h-[52px] max-h-40"
          />
          <button
            type="submit"
            disabled={!input.trim() || isStreaming}
            className="btn-primary p-2.5 shrink-0"
          >
            <PaperAirplaneIcon className="w-4 h-4" />
          </button>
        </div>
      </form>

      </>}
    </div>
  );
}
