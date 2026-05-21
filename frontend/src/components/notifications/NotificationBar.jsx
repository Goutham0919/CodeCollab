import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  BellIcon, CheckIcon, PlusIcon,
  FolderOpenIcon, CodeBracketIcon,
} from '@heroicons/react/24/outline';
import { markRead, markAllRead } from '../../store/slices/notificationSlice';
import api from '../../services/api';
import { formatDistanceToNow } from 'date-fns';
import clsx from 'clsx';

export default function NotificationBar() {
  const dispatch   = useDispatch();
  const navigate   = useNavigate();
  const { list, unreadCount } = useSelector(s => s.notification);
  const { list: workspaces }  = useSelector(s => s.workspace);
  const { user }              = useSelector(s => s.auth);
  const [open, setOpen] = useState(false);

  const handleMarkRead = async (id) => {
    dispatch(markRead(id));
    await api.patch(`/notifications/${id}/read`).catch(() => {});
  };

  const handleMarkAllRead = async () => {
    dispatch(markAllRead());
    await api.patch('/notifications/read-all').catch(() => {});
  };

  return (
    <div className="flex items-center h-11 bg-gray-900 border-b border-gray-800 relative shrink-0">
      {/* Brand mark */}
      <div className="flex items-center justify-center w-12 shrink-0 border-r border-gray-800 h-full">
        <div className="w-6 h-6 bg-brand-600 rounded flex items-center justify-center">
          <CodeBracketIcon className="w-4 h-4 text-white" />
        </div>
      </div>

      {/* Workspace tabs — scrollable, fills remaining space */}
      <div className="flex-1 flex items-center gap-0.5 px-2 overflow-x-auto scrollbar-none h-full">
        {workspaces.map((ws) => (
          <NavLink
            key={ws.id}
            to={`/workspaces/${ws.id}`}
            className={({ isActive }) => clsx(
              'flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors shrink-0 h-7',
              isActive
                ? 'bg-gray-700 text-white'
                : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
            )}
          >
            <FolderOpenIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="max-w-[140px] truncate">{ws.name}</span>
          </NavLink>
        ))}

        {/* New workspace shortcut */}
        <button
          onClick={() => navigate('/dashboard')}
          title="Go to Dashboard to create a workspace"
          className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-gray-600 hover:text-gray-300 hover:bg-gray-800 transition-colors shrink-0 h-7"
        >
          <PlusIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Right side: notifications + avatar */}
      <div className="flex items-center gap-2 px-3 border-l border-gray-800 h-full shrink-0">
        <button
          onClick={() => setOpen(o => !o)}
          className={clsx('relative btn-ghost p-1.5', unreadCount > 0 && 'text-brand-400')}
        >
          <BellIcon className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-brand-600 rounded-full text-[9px] font-bold text-white flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {user?.avatar_url ? (
          <img src={user.avatar_url} alt="" className="w-6 h-6 rounded-full ring-1 ring-gray-700" />
        ) : (
          <div className="w-6 h-6 rounded-full bg-brand-600 flex items-center justify-center text-[10px] font-bold text-white">
            {user?.username?.[0]?.toUpperCase()}
          </div>
        )}
      </div>

      {/* Notification dropdown */}
      {open && (
        <div className="absolute top-12 right-4 w-80 bg-gray-900 border border-gray-800 rounded-xl shadow-2xl z-50 animate-fade-in">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
            <span className="text-sm font-semibold text-gray-200">Notifications</span>
            {unreadCount > 0 && (
              <button onClick={handleMarkAllRead} className="text-xs text-brand-400 hover:text-brand-300">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-gray-800">
            {list.length === 0 && (
              <p className="text-gray-600 text-sm text-center py-6">No notifications</p>
            )}
            {list.map((n) => (
              <div
                key={n.id}
                className={clsx(
                  'flex items-start gap-3 px-4 py-3 hover:bg-gray-800 transition-colors',
                  !n.is_read && 'bg-gray-800/40'
                )}
              >
                {!n.is_read && (
                  <div className="w-2 h-2 bg-brand-500 rounded-full mt-1.5 shrink-0" />
                )}
                <div className={clsx('flex-1 min-w-0', n.is_read && 'ml-5')}>
                  <p className="text-sm font-medium text-gray-200 truncate">{n.title}</p>
                  {n.body && <p className="text-xs text-gray-500 mt-0.5 truncate">{n.body}</p>}
                  <p className="text-[10px] text-gray-600 mt-1">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                  </p>
                </div>
                {!n.is_read && (
                  <button
                    onClick={() => handleMarkRead(n.id)}
                    className="text-gray-600 hover:text-gray-300 mt-1"
                    title="Mark as read"
                  >
                    <CheckIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
