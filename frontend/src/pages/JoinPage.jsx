import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { CodeBracketIcon, UserGroupIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';
import api from '../services/api';

export default function JoinPage() {
  const { token } = useParams();
  const navigate  = useNavigate();
  const { user, checked } = useSelector(s => s.auth);

  const [status, setStatus]       = useState('loading'); // loading | success | error | needs-login
  const [workspace, setWorkspace] = useState(null);
  const [message, setMessage]     = useState('');

  useEffect(() => {
    if (!checked) return;
    if (!user) {
      // Save token so we can resume after login
      sessionStorage.setItem('pendingJoinToken', token);
      setStatus('needs-login');
      return;
    }
    join();
  }, [checked, user]);

  async function join() {
    setStatus('loading');
    try {
      const { data } = await api.post(`/workspaces/join/${token}`);
      setWorkspace(data);
      setStatus('success');
      setTimeout(() => navigate(`/workspaces/${data.workspaceId}`), 2000);
    } catch (err) {
      const msg = err.response?.data?.error || 'Invalid or expired invite link.';
      setMessage(msg);
      setStatus('error');
    }
  }

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-400">Joining workspace…</p>
      </div>
    );
  }

  if (status === 'needs-login') {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="card max-w-md w-full text-center space-y-5">
          <CodeBracketIcon className="w-12 h-12 text-brand-400 mx-auto" />
          <h1 className="text-2xl font-bold text-gray-100">You're invited!</h1>
          <p className="text-gray-400">Log in or create an account to join the workspace.</p>
          <div className="flex gap-3 justify-center">
            <button
              className="btn-primary"
              onClick={() => navigate(`/login?next=/join/${token}`)}
            >
              Log in
            </button>
            <button
              className="btn-secondary"
              onClick={() => navigate(`/register?next=/join/${token}`)}
            >
              Register
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="card max-w-md w-full text-center space-y-4">
          <CheckCircleIcon className="w-14 h-14 text-green-400 mx-auto" />
          <h1 className="text-2xl font-bold text-gray-100">You're in!</h1>
          <p className="text-gray-400">
            Joined <span className="text-gray-100 font-medium">{workspace?.name || 'the workspace'}</span>.
            Redirecting…
          </p>
          <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      </div>
    );
  }

  // error
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="card max-w-md w-full text-center space-y-4">
        <XCircleIcon className="w-14 h-14 text-red-400 mx-auto" />
        <h1 className="text-2xl font-bold text-gray-100">Invite invalid</h1>
        <p className="text-gray-400">{message}</p>
        <button className="btn-primary" onClick={() => navigate('/dashboard')}>
          Go to Dashboard
        </button>
      </div>
    </div>
  );
}
