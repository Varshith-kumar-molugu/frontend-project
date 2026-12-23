import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { Avatar } from '../ui/CommonUI';

export function ProfileModule() {
  const { db, currentUser, updateUserProfile, notify } = useSms();

  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [email, setEmail] = useState(currentUser?.email ?? '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  if (!currentUser) return null;

  const studentRecord =
    currentUser.role === 'STUDENT'
      ? db.students.find((s) => s.id === currentUser.linkedEntityId)
      : undefined;
  const facultyRecord =
    currentUser.role === 'FACULTY'
      ? db.faculty.find((f) => f.id === currentUser.linkedEntityId)
      : undefined;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      notify('error', 'Name and email are required');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      notify('error', 'New password must be at least 6 characters');
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      notify('error', 'Passwords do not match');
      return;
    }

    updateUserProfile({
      fullName: fullName.trim(),
      email: email.trim(),
      avatarUrl: avatarUrl.trim() || undefined,
      ...(newPassword ? { password: newPassword } : {}),
    });
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
          Account & Profile
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your institutional account details and login password.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center gap-4">
        <Avatar src={currentUser.avatarUrl} name={currentUser.fullName} size="xl" />
        <div>
          <h2 className="text-lg font-display font-semibold text-slate-900">{currentUser.fullName}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            @{currentUser.username} · {currentUser.role}
          </p>
          {studentRecord && (
            <p className="text-xs text-indigo-800 font-mono mt-1">
              {studentRecord.studentCode} · {studentRecord.program} · Semester {studentRecord.semester}
            </p>
          )}
          {facultyRecord && (
            <p className="text-xs text-indigo-800 font-mono mt-1">
              {facultyRecord.facultyCode} · {facultyRecord.designation}
            </p>
          )}
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Institutional Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Avatar URL (optional)</label>
          <input
            type="text"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              New Password (leave blank to keep current)
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg"
          >
            <Save className="w-3.5 h-3.5" />
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}
