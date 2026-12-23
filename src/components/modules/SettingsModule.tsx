import React, { useState } from 'react';
import { Plus, RotateCcw, Save, Search } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { GradingConfig, UserRole } from '../../types/sms';
import { ConfirmDialog, Modal, StatusText } from '../ui/CommonUI';

export function SettingsModule() {
  const {
    db,
    updateGradingConfig,
    toggleUserActive,
    createOrUpdateUser,
    resetAllPrototypeData,
  } = useSms();

  const [tab, setTab] = useState<'grading' | 'users' | 'logs' | 'data'>('grading');
  const [configDraft, setConfigDraft] = useState<GradingConfig>(db.gradingConfig);

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    fullName: '',
    username: '',
    email: '',
    password: 'Password123!',
    role: 'FACULTY' as UserRole,
    linkedEntityId: '',
  });

  const [logSearch, setLogSearch] = useState('');
  const [logRoleFilter, setLogRoleFilter] = useState('ALL');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleSaveGrading = (e: React.FormEvent) => {
    e.preventDefault();
    updateGradingConfig(configDraft);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.fullName.trim() || !newUser.email.trim() || !newUser.username.trim()) return;
    createOrUpdateUser({
      fullName: newUser.fullName.trim(),
      username: newUser.username.trim(),
      email: newUser.email.trim(),
      password: newUser.password,
      role: newUser.role,
      linkedEntityId: newUser.linkedEntityId || undefined,
      isActive: true,
    });
    setUserModalOpen(false);
    setNewUser({
      fullName: '',
      username: '',
      email: '',
      password: 'Password123!',
      role: 'FACULTY',
      linkedEntityId: '',
    });
  };

  const filteredLogs = db.auditLogs.filter((log) => {
    if (logRoleFilter !== 'ALL' && log.role !== logRoleFilter) return false;
    const q = logSearch.trim().toLowerCase();
    if (
      q &&
      !log.action.toLowerCase().includes(q) &&
      !log.details.toLowerCase().includes(q) &&
      !log.userName.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
          Administration & Settings
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Configure grading policies, manage institutional user accounts, inspect audit logs, and manage local prototype storage.
        </p>
      </div>

      {/* Segmented Navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('grading')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'grading' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Grading & Attendance Policy
        </button>
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'users' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          User Accounts ({db.users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('logs')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'logs' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          System Activity Logs
        </button>
        <button
          type="button"
          onClick={() => setTab('data')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'data' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Prototype Storage
        </button>
      </div>

      {tab === 'grading' && (
        <form onSubmit={handleSaveGrading} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900">
              Configurable Grading & Attendance Thresholds
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes immediately recalculate student percentages, letter grades, and attendance warnings across the platform.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Max Internal Marks</label>
              <input
                type="number"
                min={5}
                max={100}
                value={configDraft.maxInternal}
                onChange={(e) => setConfigDraft({ ...configDraft, maxInternal: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Max Assignment Marks</label>
              <input
                type="number"
                min={5}
                max={100}
                value={configDraft.maxAssignment}
                onChange={(e) => setConfigDraft({ ...configDraft, maxAssignment: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Max Exam Marks</label>
              <input
                type="number"
                min={10}
                max={200}
                value={configDraft.maxExam}
                onChange={(e) => setConfigDraft({ ...configDraft, maxExam: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Min Attendance %</label>
              <input
                type="number"
                min={50}
                max={95}
                value={configDraft.attendanceThreshold}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, attendanceThreshold: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-900 mb-3">Grade Scale Thresholds</h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 px-4">Grade</th>
                    <th className="py-2.5 px-4">Min Percentage (%)</th>
                    <th className="py-2.5 px-4">Grade Points</th>
                    <th className="py-2.5 px-4">Standing Label</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {configDraft.scale.map((rule, idx) => (
                    <tr key={rule.grade}>
                      <td className="py-2 px-4 font-semibold text-indigo-900">{rule.grade}</td>
                      <td className="py-2 px-4">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={rule.minPercent}
                          onChange={(e) => {
                            const updated = configDraft.scale.map((r, i) =>
                              i === idx ? { ...r, minPercent: Number(e.target.value) } : r
                            );
                            setConfigDraft({ ...configDraft, scale: updated });
                          }}
                          className="w-20 px-2 py-1 border border-slate-300 rounded-md tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={4}
                          value={rule.gradePoints}
                          onChange={(e) => {
                            const updated = configDraft.scale.map((r, i) =>
                              i === idx ? { ...r, gradePoints: Number(e.target.value) } : r
                            );
                            setConfigDraft({ ...configDraft, scale: updated });
                          }}
                          className="w-20 px-2 py-1 border border-slate-300 rounded-md tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-4 text-slate-600">{rule.label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg"
            >
              <Save className="w-3.5 h-3.5" />
              Save Grading Configuration
            </button>
          </div>
        </form>
      )}

      {tab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">User Accounts & Role Permissions</h2>
              <p className="text-xs text-slate-500 mt-0.5">Manage login access across Admin, Faculty, and Student roles.</p>
            </div>
            <button
              type="button"
              onClick={() => setUserModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Create User
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-semibold text-slate-900">{u.fullName}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">{u.username}</td>
                    <td className="py-3 px-4 text-slate-700">{u.email}</td>
                    <td className="py-3 px-4 font-medium text-indigo-800">{u.role}</td>
                    <td className="py-3 px-4">
                      <StatusText tone={u.isActive ? 'success' : 'warning'} label={u.isActive ? 'Active' : 'Disabled'} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u.id)}
                        className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50 text-slate-700"
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search activity logs..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <select
              value={logRoleFilter}
              onChange={(e) => setLogRoleFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">ADMIN</option>
              <option value="FACULTY">FACULTY</option>
              <option value="STUDENT">STUDENT</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900">{log.userName}</span>
                      <span className="text-slate-400 ml-1.5">({log.role})</span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{log.module}</td>
                    <td className="py-3 px-4 font-medium text-indigo-900">{log.action}</td>
                    <td className="py-3 px-4 text-slate-600">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-display font-semibold text-slate-900">
            Local Prototype Persistence
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            This prototype runs with a separated client-side relational data service stored in browser localStorage rather than a live Django/PostgreSQL server. You can restore the initial Student Management dataset at any time.
          </p>
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Prototype Dataset
          </button>
        </div>
      )}

      <Modal open={userModalOpen} onClose={() => setUserModalOpen(false)} title="Create User Account">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={newUser.fullName}
                onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Username *</label>
              <input
                type="text"
                required
                value={newUser.username}
                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Initial Password *</label>
              <input
                type="text"
                required
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole, linkedEntityId: '' })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="ADMIN">ADMIN</option>
                <option value="FACULTY">FACULTY</option>
                <option value="STUDENT">STUDENT</option>
              </select>
            </div>
            {newUser.role !== 'ADMIN' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Link to {newUser.role === 'FACULTY' ? 'Faculty Record' : 'Student Record'}
                </label>
                <select
                  value={newUser.linkedEntityId}
                  onChange={(e) => setNewUser({ ...newUser, linkedEntityId: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">None</option>
                  {newUser.role === 'FACULTY'
                    ? db.faculty.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.facultyCode} · {f.fullName}
                        </option>
                      ))
                    : db.students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.studentCode} · {s.fullName}
                        </option>
                      ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg"
            >
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Prototype Dataset"
        message="Restore all students, faculty, courses, attendance, marks, and settings back to the initial seed dataset?"
        confirmLabel="Reset Data"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          resetAllPrototypeData();
          setResetConfirmOpen(false);
        }}
      />
    </div>
  );
}
