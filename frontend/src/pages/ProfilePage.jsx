import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from '../hooks/useForm';
import { setUser } from '../store/slices/authSlice';
import api  from '../services/api';
import toast from 'react-hot-toast';
import { CameraIcon, KeyIcon, UserIcon } from '@heroicons/react/24/outline';

export default function ProfilePage() {
  const dispatch        = useDispatch();
  const { user }        = useSelector(s => s.auth);
  const [activeTab, setActiveTab] = useState('profile');
  const [saving,    setSaving]    = useState(false);

  const { values: profile, handleChange: handleProfileChange, setValues: setProfile } = useForm({
    displayName: user?.display_name || '',
    bio:         user?.bio || '',
    avatarUrl:   user?.avatar_url || '',
  });

  const { values: passwords, handleChange: handlePwChange, setValues: resetPw } = useForm({
    currentPassword: '',
    newPassword:     '',
    confirmPassword: '',
  });

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch('/users/me', profile);
      dispatch(setUser({ ...user, ...data.user }));
      toast.success('Profile updated!');
    } catch { toast.error('Failed to update profile'); }
    finally { setSaving(false); }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      return toast.error('Passwords do not match');
    }
    setSaving(true);
    try {
      await api.post('/users/me/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword:     passwords.newPassword,
      });
      toast.success('Password changed!');
      resetPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to change password');
    } finally { setSaving(false); }
  };

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-100 mb-8">Account Settings</h1>

      {/* Profile overview card */}
      <div className="card flex items-center gap-5 mb-8">
        <div className="relative">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="" className="w-20 h-20 rounded-full object-cover" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center text-3xl font-bold text-white">
              {user?.username?.[0]?.toUpperCase()}
            </div>
          )}
        </div>
        <div>
          <h2 className="text-xl font-semibold text-gray-100">{user?.display_name || user?.username}</h2>
          <p className="text-gray-500">@{user?.username}</p>
          <p className="text-gray-600 text-sm mt-0.5">{user?.email}</p>
          {user?.github_id && (
            <span className="badge bg-gray-800 text-gray-400 mt-1 text-xs">GitHub connected</span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-gray-800">
        {[
          { key: 'profile',  icon: UserIcon, label: 'Profile' },
          { key: 'security', icon: KeyIcon,  label: 'Security' },
        ].map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              activeTab === key
                ? 'border-brand-500 text-brand-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Profile tab */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-5 max-w-md">
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Display Name</label>
            <input
              name="displayName"
              value={profile.displayName}
              onChange={handleProfileChange}
              placeholder="Your display name"
              maxLength={100}
              className="input"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Bio</label>
            <textarea
              name="bio"
              value={profile.bio}
              onChange={handleProfileChange}
              placeholder="Tell collaborators about yourself…"
              rows={4}
              maxLength={500}
              className="input resize-none"
            />
            <p className="text-right text-xs text-gray-600 mt-1">{profile.bio.length}/500</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">Avatar URL</label>
            <input
              name="avatarUrl"
              value={profile.avatarUrl}
              onChange={handleProfileChange}
              placeholder="https://…"
              type="url"
              className="input"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Security tab */}
      {activeTab === 'security' && (
        <div className="max-w-md">
          {user?.github_id && !user?.password_hash && (
            <div className="card bg-blue-900/20 border-blue-800 mb-5">
              <p className="text-sm text-blue-300">
                Your account uses GitHub login. Password change is unavailable for OAuth-only accounts.
              </p>
            </div>
          )}
          <form onSubmit={handleChangePassword} className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-300 mb-4">Change Password</h3>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Current Password</label>
              <input
                type="password"
                name="currentPassword"
                value={passwords.currentPassword}
                onChange={handlePwChange}
                required
                className="input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">New Password</label>
              <input
                type="password"
                name="newPassword"
                value={passwords.newPassword}
                onChange={handlePwChange}
                required
                minLength={8}
                className="input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Confirm New Password</label>
              <input
                type="password"
                name="confirmPassword"
                value={passwords.confirmPassword}
                onChange={handlePwChange}
                required
                className="input"
              />
            </div>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
