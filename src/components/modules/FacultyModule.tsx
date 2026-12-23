import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Edit2, Eye, KeyRound, Plus, Search, Trash2, Users } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { buildUsernameFromEmail } from '../../services/smsDatabase';
import { Faculty } from '../../types/sms';
import { exportToCsv } from '../../utils/exportUtils';
import { Avatar, ConfirmDialog, EmptyState, Modal, StatusText } from '../ui/CommonUI';

const EMPTY_FACULTY: Omit<Faculty, 'id'> = {
  facultyCode: '',
  fullName: '',
  profilePhoto: '',
  email: '',
  phone: '',
  departmentId: 'dept-cse',
  designation: 'Assistant Professor',
  qualification: '',
  officeRoom: '',
};

export function FacultyModule() {
  const { db, currentUser, upsertFaculty, deleteFaculty } = useSms();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Faculty, 'id'>>(EMPTY_FACULTY);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('Password123!');
  const [loginActive, setLoginActive] = useState(true);
  const [assignedCourseIds, setAssignedCourseIds] = useState<string[]>([]);
  const [courseSearch, setCourseSearch] = useState('');
  const [formError, setFormError] = useState('');

  const [viewingFaculty, setViewingFaculty] = useState<Faculty | null>(null);
  const [deletingFaculty, setDeletingFaculty] = useState<Faculty | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.faculty.filter((f) => {
      const linkedUser = db.users.find((u) => u.linkedEntityId === f.id && u.role === 'FACULTY');
      if (
        q &&
        !f.fullName.toLowerCase().includes(q) &&
        !f.facultyCode.toLowerCase().includes(q) &&
        !f.email.toLowerCase().includes(q) &&
        !(linkedUser?.username.toLowerCase().includes(q) ?? false)
      ) {
        return false;
      }
      if (deptFilter !== 'ALL' && f.departmentId !== deptFilter) return false;
      return true;
    });
  }, [db.faculty, db.users, search, deptFilter]);

  const openAdd = () => {
    const maxCodeNum = db.faculty.reduce((max, f) => {
      const match = /^FAC-(\d+)$/i.exec(f.facultyCode.trim());
      return match ? Math.max(max, Number(match[1])) : max;
    }, 100);
    const code = `FAC-${maxCodeNum + 1}`;
    setEditingId(null);
    setForm({
      ...EMPTY_FACULTY,
      facultyCode: code,
      departmentId: db.departments[0]?.id ?? 'dept-cse',
    });
    setLoginUsername(code.toLowerCase());
    setLoginPassword('Password123!');
    setLoginActive(true);
    setAssignedCourseIds([]);
    setCourseSearch('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (fac: Faculty) => {
    const linkedUser = db.users.find((u) => u.linkedEntityId === fac.id && u.role === 'FACULTY');
    setEditingId(fac.id);
    const { id: _id, ...rest } = fac;
    setForm(rest);
    setLoginUsername(linkedUser?.username ?? buildUsernameFromEmail(fac.email, fac.facultyCode));
    setLoginPassword(linkedUser?.password ?? 'Password123!');
    setLoginActive(linkedUser?.isActive ?? true);
    setAssignedCourseIds(db.courses.filter((c) => c.facultyId === fac.id).map((c) => c.id));
    setCourseSearch('');
    setFormError('');
    setFormOpen(true);
  };

  const toggleCourseAssign = (courseId: string) => {
    setAssignedCourseIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.facultyCode.trim() || !form.fullName.trim() || !form.email.trim()) {
      setFormError('Faculty ID, Full Name, and Email are required.');
      return;
    }
    if (!loginUsername.trim() || loginPassword.length < 6) {
      setFormError('Faculty login username and password (min 6 characters) are required.');
      return;
    }

    upsertFaculty(
      { ...form, id: editingId ?? undefined },
      { username: loginUsername.trim(), password: loginPassword, isActive: loginActive },
      assignedCourseIds
    );
    setFormOpen(false);
  };

  const handleExportCsv = () => {
    exportToCsv(
      'northbridge-faculty',
      ['Faculty ID', 'Full Name', 'Login Username', 'Email', 'Phone', 'Department', 'Designation', 'Office Room', 'Assigned Courses', 'Attendance %', 'Attendance Records'],
      filtered.map((f) => {
        const dept = db.departments.find((d) => d.id === f.departmentId);
        const linkedUser = db.users.find((u) => u.linkedEntityId === f.id && u.role === 'FACULTY');
        const assignedCourses = db.courses.filter((c) => c.facultyId === f.id);
        const assignedIds = new Set(assignedCourses.map((c) => c.id));
        const attRecords = db.attendance.filter((a) => assignedIds.has(a.courseId));
        const presentCount = attRecords.filter((a) => a.status === 'Present').length;
        const attPct = attRecords.length > 0 ? `${Math.round((presentCount / attRecords.length) * 1000) / 10}%` : '—';
        const assigned = assignedCourses.map((c) => c.courseCode).join('; ');
        return [
          f.facultyCode,
          f.fullName,
          linkedUser?.username ?? '',
          f.email,
          f.phone,
          dept?.code ?? '',
          f.designation,
          f.officeRoom,
          assigned || 'Unassigned',
          attPct,
          attRecords.length,
        ];
      })
    );
  };

  const selectableCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return [...db.courses]
      .sort((a, b) => a.semester - b.semester || a.courseCode.localeCompare(b.courseCode))
      .filter(
        (c) =>
          !q ||
          c.courseCode.toLowerCase().includes(q) ||
          c.courseName.toLowerCase().includes(q)
      );
  }, [db.courses, courseSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Faculty Directory
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage academic staff profiles, saved faculty login accounts, department affiliations, and course assignments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Faculty
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Faculty ID, name, username, or email..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          aria-label="Filter by department"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-600"
        >
          <option value="ALL">All Departments</option>
          {db.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} · {d.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No faculty members found"
          description="No faculty match your search criteria."
          actionLabel={
            search || deptFilter !== 'ALL'
              ? 'Reset Filters'
              : isAdmin
                ? 'Add Faculty Member'
                : undefined
          }
          onAction={
            search || deptFilter !== 'ALL'
              ? () => {
                  setSearch('');
                  setDeptFilter('ALL');
                }
              : isAdmin
                ? openAdd
                : undefined
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Faculty ID</th>
                  <th className="py-3 px-4">Name & Contact</th>
                  <th className="py-3 px-4">Login Account</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Assigned Courses</th>
                  <th className="py-3 px-4 text-right">Attendance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((fac) => {
                  const dept = db.departments.find((d) => d.id === fac.departmentId);
                  const assigned = db.courses.filter((c) => c.facultyId === fac.id);
                  const assignedCourseIdSet = new Set(assigned.map((c) => c.id));
                  const activeStudentCount = new Set(
                    db.enrollments
                      .filter((e) => assignedCourseIdSet.has(e.courseId) && e.status === 'Enrolled')
                      .map((e) => e.studentId)
                  ).size;
                  const attRecords = db.attendance.filter((a) => assignedCourseIdSet.has(a.courseId));
                  const attPresent = attRecords.filter((a) => a.status === 'Present').length;
                  const attRate =
                    attRecords.length > 0
                      ? Math.round((attPresent / attRecords.length) * 1000) / 10
                      : null;
                  const linkedUser = db.users.find(
                    (u) => u.linkedEntityId === fac.id && u.role === 'FACULTY'
                  );
                  return (
                    <tr key={fac.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                        {fac.facultyCode}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar src={fac.profilePhoto} name={fac.fullName} size="sm" />
                          <div>
                            <div className="font-semibold text-slate-900">{fac.fullName}</div>
                            <div className="text-slate-500">
                              {fac.email} · {fac.phone}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {linkedUser ? (
                          <div>
                            <div className="font-mono text-slate-800">@{linkedUser.username}</div>
                            <div className="text-[11px] text-slate-500">
                              {linkedUser.isActive ? 'Login Enabled' : 'Login Disabled'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Not linked</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div className="font-medium">{dept?.code ?? '—'}</div>
                        <div className="text-slate-500">{fac.officeRoom}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div className="font-medium text-slate-900">{fac.designation}</div>
                        {fac.qualification && (
                          <div className="text-[11px] text-slate-500">{fac.qualification}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {assigned.length === 0 ? (
                          <span className="text-slate-400">Unassigned</span>
                        ) : (
                          <div>
                            <div className="font-medium text-slate-800">
                              {assigned.map((c) => c.courseCode).join(', ')}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {assigned.length} {assigned.length === 1 ? 'course' : 'courses'} · {activeStudentCount} {activeStudentCount === 1 ? 'student' : 'students'}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {attRate !== null ? (
                          <div>
                            <div
                              className={`font-semibold ${
                                attRate < db.gradingConfig.attendanceThreshold
                                  ? 'text-amber-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {attRate}%
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {attRecords.length} {attRecords.length === 1 ? 'record' : 'records'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">No sessions</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingFaculty(fac)}
                            aria-label={`View ${fac.fullName}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-indigo-800 hover:bg-indigo-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(fac)}
                                aria-label={`Edit ${fac.fullName}`}
                                className="p-1.5 rounded-md text-slate-500 hover:text-indigo-800 hover:bg-indigo-50"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingFaculty(fac)}
                                aria-label={`Delete ${fac.fullName}`}
                                className="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 text-[11px] text-slate-500 tabular-nums">
            Showing {filtered.length} of {db.faculty.length} faculty members
          </div>
        </div>
      )}

      {/* Add/Edit Faculty Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Faculty Profile & Login' : 'Add Faculty Member & Login'}
        subtitle="Update contact details, academic rank, saved login credentials, and assigned courses."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Faculty ID *</label>
              <input
                type="text"
                required
                value={form.facultyCode}
                onChange={(e) => setForm({ ...form, facultyCode: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                {db.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} · {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Designation</label>
              <input
                type="text"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Qualification</label>
              <input
                type="text"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Office Room</label>
              <input
                type="text"
                value={form.officeRoom}
                onChange={(e) => setForm({ ...form, officeRoom: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          {/* Saved Faculty Login Credentials */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <KeyRound className="w-3.5 h-3.5 text-indigo-700" />
                Saved Faculty Login Credentials
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={loginActive}
                  onChange={(e) => setLoginActive(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-800"
                />
                Login Enabled
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Login Username *</label>
                <input
                  type="text"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Login Password *</label>
                <input
                  type="text"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label className="block text-xs font-semibold text-slate-800">
                Assign Courses ({assignedCourseIds.length} selected)
              </label>
              <input
                type="search"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Filter courses..."
                className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2.5 bg-slate-50 rounded-lg border border-slate-200">
              {selectableCourses.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assignedCourseIds.includes(c.id)}
                    onChange={() => toggleCourseAssign(c.id)}
                    className="rounded border-slate-300 text-indigo-800 focus:ring-indigo-600"
                  />
                  <span className="truncate">
                    <span className="font-mono font-medium">{c.courseCode}</span> · {c.courseName} (Sem {c.semester})
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg"
            >
              {editingId ? 'Save Changes' : 'Add Faculty & Login'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Faculty Profile View Modal */}
      <Modal
        open={Boolean(viewingFaculty)}
        onClose={() => setViewingFaculty(null)}
        title="Faculty Profile & Login"
      >
        {viewingFaculty && (() => {
          const dept = db.departments.find((d) => d.id === viewingFaculty.departmentId);
          const courses = db.courses.filter((c) => c.facultyId === viewingFaculty.id);
          const linkedUser = db.users.find(
            (u) => u.linkedEntityId === viewingFaculty.id && u.role === 'FACULTY'
          );
          return (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <Avatar src={viewingFaculty.profilePhoto} name={viewingFaculty.fullName} size="xl" />
                <div>
                  <h3 className="text-lg font-display font-semibold text-slate-900">
                    {viewingFaculty.fullName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {viewingFaculty.facultyCode} · {viewingFaculty.designation}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{dept?.name}</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block">Saved Login Username</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {linkedUser ? `@${linkedUser.username}` : 'Not created'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Login Email</span>
                  <span className="font-medium text-slate-900 break-all">
                    {linkedUser?.email ?? viewingFaculty.email}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Portal Access</span>
                  <StatusText
                    tone={linkedUser?.isActive ? 'success' : 'warning'}
                    label={linkedUser?.isActive ? 'Active Login' : 'Disabled'}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 block">Email</span>
                  <span className="font-medium text-slate-900">{viewingFaculty.email}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Phone</span>
                  <span className="font-medium text-slate-900 tabular-nums">{viewingFaculty.phone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Qualification</span>
                  <span className="font-medium text-slate-900">{viewingFaculty.qualification || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Office</span>
                  <span className="font-medium text-slate-900">{viewingFaculty.officeRoom || '—'}</span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-700" />
                  Assigned Courses & Attendance ({courses.length})
                </h4>
                {courses.length === 0 ? (
                  <p className="text-xs text-slate-500">No courses currently assigned.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-48 overflow-y-auto">
                    {courses.map((c) => {
                      const courseAtt = db.attendance.filter((a) => a.courseId === c.id);
                      const coursePresent = courseAtt.filter((a) => a.status === 'Present').length;
                      const courseAttPct =
                        courseAtt.length > 0
                          ? `${Math.round((coursePresent / courseAtt.length) * 1000) / 10}%`
                          : 'No sessions';
                      return (
                        <div key={c.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs gap-3">
                          <div className="min-w-0">
                            <span className="font-mono font-semibold text-slate-900">{c.courseCode}</span>
                            <span className="ml-2 text-slate-700">{c.courseName}</span>
                          </div>
                          <span className="text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                            Sem {c.semester} · {c.credits} cr · Att: {courseAttPct} ({courseAtt.length})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewingFaculty(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Close
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingFaculty;
                      setViewingFaculty(null);
                      openEdit(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit Profile & Courses
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingFaculty)}
        title="Remove Faculty Member"
        message={`Are you sure you want to remove ${deletingFaculty?.fullName ?? ''} and their login account? Courses currently assigned to them will become unassigned.`}
        onCancel={() => setDeletingFaculty(null)}
        onConfirm={() => {
          if (deletingFaculty) deleteFaculty(deletingFaculty.id);
          setDeletingFaculty(null);
        }}
      />
    </div>
  );
}
