import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setUser } from '../store/slices/authSlice';
import api from '../services/api';

export default function AuthCallbackPage() {
  const navigate       = useNavigate();
  const dispatch       = useDispatch();
  const [params]       = useSearchParams();

  useEffect(() => {
    const accessToken  = params.get('accessToken');
    const refreshToken = params.get('refreshToken');

    if (!accessToken) {
      navigate('/login?error=oauth_failed', { replace: true });
      return;
    }

    localStorage.setItem('accessToken',  accessToken);
    localStorage.setItem('refreshToken', refreshToken || '');

    // Fetch user profile with the new token
    api.get('/auth/me')
      .then(({ data }) => {
        dispatch(setUser(data.user));
        navigate('/dashboard', { replace: true });
      })
      .catch(() => {
        localStorage.clear();
        navigate('/login?error=profile_fetch_failed', { replace: true });
      });
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4">
      <div className="w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      <p className="text-gray-400 text-sm">Completing sign-in…</p>
    </div>
  );
}
