import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from '../hooks/useForm';
import { register, clearError } from '../store/slices/authSlice';
import { CodeBracketIcon } from '@heroicons/react/24/outline';

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, loading, error } = useSelector(s => s.auth);
  const { values, handleChange } = useForm({ email: '', username: '', password: '', displayName: '' });

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
    return () => dispatch(clearError());
  }, [user, navigate, dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = await dispatch(register(values));
    if (!result.error) navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center">
            <CodeBracketIcon className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-white">CodeCollab</h1>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-gray-100 mb-6">Create your account</h2>

          {error && (
            <div className="mb-4 p-3 bg-red-900/30 border border-red-800 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Display Name</label>
              <input type="text" name="displayName" value={values.displayName} onChange={handleChange} placeholder="Your name" className="input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Username <span className="text-red-500">*</span></label>
              <input type="text" name="username" value={values.username} onChange={handleChange} required placeholder="johndoe" className="input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Email <span className="text-red-500">*</span></label>
              <input type="email" name="email" value={values.email} onChange={handleChange} required placeholder="you@example.com" className="input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Password <span className="text-red-500">*</span></label>
              <input type="password" name="password" value={values.password} onChange={handleChange} required placeholder="Min. 8 characters" minLength={8} className="input" />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-gray-600 mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-brand-400 hover:text-brand-300">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
