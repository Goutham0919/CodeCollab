import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import {
  ChatBubbleLeftRightIcon, PaperAirplaneIcon,
  ChevronUpIcon, ChevronDownIcon,
} from '@heroicons/react/24/outline';
import { formatDistanceToNow } from 'date-fns';
import api from '../../services/api';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export default function WorkspaceChatPanel({ workspaceId, isMinimized, onMinimize }) {
  const { user } = useSelector(s => s.auth);
  const [messages, setMessages] = useState([]);
  const [input,    setInput]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!workspaceId) return;
    api.get(`/chat/${workspaceId}`)
      .then(({ data }) => setMessages(data.messages || []))
      .catch(() => {});
  }, [workspaceId]);

  useEffect(() => {
    if (!isMinimized) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isMinimized]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || !workspaceId) return;
    const text = input.trim();
    setInput('');
    setLoading(true);
    try {
      const { data } = await api.post(`/chat/${workspaceId}`, { content: text, messageType: 'text' });
      setMessages(m => [...m, data.message]);
    } catch {
      toast.error('Failed to send message');
      setInput(text);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 border-t border-gray-700">
      {/* Header */}
      <div className="flex items-center px-3 py-2 border-b border-gray-800 shrink-0">
        <ChatBubbleLeftRightIcon className="w-3.5 h-3.5 text-green-400 mr-1.5 shrink-0" />
        <span className="text-xs font-semibold text-gray-300 flex-1">Workspace Chat</span>
        <button
          onClick={onMinimize}
          title={isMinimized ? 'Expand' : 'Minimize'}
          className="btn-ghost p-1"
        >
          {isMinimized
            ? <ChevronDownIcon className="w-3.5 h-3.5" />
            : <ChevronUpIcon   className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Body — hidden when minimized */}
      {!isMinimized && (
        <>
          {!workspaceId ? (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-xs text-gray-600 text-center px-4">
                Workspace not loaded.<br />Open a file from a workspace to chat.
              </p>
            </div>
          ) : (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {messages.length === 0 && (
                  <p className="text-xs text-gray-600 text-center py-6">
                    No messages yet. Start the conversation!
                  </p>
                )}
                {messages.map(msg => {
                  const isMe = String(msg.user_id) === String(user?.id);
                  return (
                    <div key={msg.id} className={clsx('flex items-start gap-2', isMe && 'flex-row-reverse')}>
                      <div className={clsx(
                        'w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0',
                        isMe ? 'bg-brand-600' : 'bg-gray-700'
                      )}>
                        {(msg.username || 'U')[0].toUpperCase()}
                      </div>
                      <div className={clsx('max-w-[80%]', isMe && 'items-end flex flex-col')}>
                        <div className="flex items-baseline gap-1.5 mb-0.5">
                          {!isMe && <span className="text-[10px] font-medium text-gray-400">{msg.display_name || msg.username}</span>}
                          <span className="text-[9px] text-gray-600">
                            {formatDistanceToNow(new Date(msg.created_at), { addSuffix: true })}
                          </span>
                        </div>
                        <p className={clsx(
                          'text-xs rounded-xl px-2.5 py-1.5 leading-relaxed',
                          isMe
                            ? 'bg-brand-600 text-white rounded-tr-none'
                            : 'bg-gray-800 text-gray-200 rounded-tl-none',
                          msg.message_type === 'code' && 'font-mono bg-gray-950 text-green-400'
                        )}>
                          {msg.content}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <form onSubmit={handleSend} className="flex gap-2 p-3 border-t border-gray-800 shrink-0">
                <input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Message…"
                  disabled={loading}
                  className="input flex-1 text-xs py-1.5"
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); } }}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="btn-primary p-2 shrink-0"
                >
                  <PaperAirplaneIcon className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </>
      )}
    </div>
  );
}
