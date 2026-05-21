import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';

import { checkAuth } from './store/slices/authSlice';
import ProtectedRoute from './components/common/ProtectedRoute';
import Layout from './components/common/Layout';

// Pages
import LoginPage         from './pages/LoginPage';
import RegisterPage      from './pages/RegisterPage';
import AuthCallbackPage  from './pages/AuthCallbackPage';
import DashboardPage     from './pages/DashboardPage';
import WorkspacePage     from './pages/WorkspacePage';
import EditorPage        from './pages/EditorPage';
import ProfilePage       from './pages/ProfilePage';
import NotFoundPage      from './pages/NotFoundPage';
import JoinPage          from './pages/JoinPage';

export default function App() {
  const dispatch = useDispatch();
  const { checked } = useSelector(s => s.auth);

  useEffect(() => {
    dispatch(checkAuth());
  }, [dispatch]);

  if (!checked) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-950">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <Routes>
      {/* Public */}
      <Route path="/login"           element={<LoginPage />} />
      <Route path="/register"        element={<RegisterPage />} />
      <Route path="/auth/callback"   element={<AuthCallbackPage />} />
      <Route path="/join/:token"     element={<JoinPage />} />

      {/* Protected */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/"               element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard"      element={<DashboardPage />} />
          <Route path="/workspaces/:id" element={<WorkspacePage />} />
          <Route path="/editor/:fileId" element={<EditorPage />} />
          <Route path="/profile"        element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
