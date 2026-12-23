import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Edit2,
  Eye,
  GraduationCap,
  KeyRound,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import {
  buildUsernameFromEmail,
  calculateAttendanceStats,
  calculateMarkSummary,
} from '../../services/smsDatabase';
import { GenderOption, Student, StudentStatus } from '../../types/sms';
import { exportToCsv } from '../../utils/exportUtils';
import { Avatar, ConfirmDialog, EmptyState, Modal, StatusText } from '../ui/CommonUI';

const PAGE_SIZE = 7;

const EMPTY_FORM: Omit<Student, 'id'> = {
  studentCode: '',
  fullName: '',
  profilePhoto: '',
  dateOfBirth: '2005-01-15',
  gender: 'Female',
  email: '',
  phone: '',
  address: '',
  departmentId: 'dept-cse',
  program: 'B.S. Computer Science',
  semester: 1,
  academicYear: '2026-2027',
  admissionDate: new Date().toISOString().slice(0, 10),
  guardianName: '',
  guardianPhone: '',
  status: 'Active',
};

export function StudentsModule() {
  const { db, currentUser, upsertStudent, deleteStudent, toggleStudentStatus } = useSms();
  const isAdmin = currentUser?.role === 'ADMIN';
  const isFaculty = currentUser?.role === 'FACULTY';

  const [facultyScope, setFacultyScope] = useState<'courses' | 'all'>('all');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [semFilter, setSemFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortField, setSortField] = useState<'studentCode' | 'fullName' | 'semester'>('studentCode');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Student, 'id'>>(EMPTY_FORM);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('Password123!');
  const [loginActive, setLoginActive] = useState(true);
  const [autoEnroll, setAutoEnroll] = useState(true);
  const [formError, setFormError] = useState('');

  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  const scopedStudents = useMemo(() => {
    if (isAdmin) return db.students;
    if (isFaculty) {
      if (facultyScope === 'all') return db.students;
      const assignedCourseIds = db.courses
        .filter((c) => c.facultyId === currentUser?.linkedEntityId)
        .map((c) => c.id);
      const enrolledIds = new Set(
        db.enrollments
          .filter((e) => assignedCourseIds.includes(e.courseId) && e.status === 'Enrolled')
          .map((e) => e.studentId)
      );
      return db.students.filter((s) => enrolledIds.has(s.id));
    }
    return [];
  }, [db.students, db.courses, db.enrollments, isAdmin, isFaculty, facultyScope, currentUser]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedStudents
      .filter((s) => {
        const linkedUser = db.users.find((u) => u.linkedEntityId === s.id && u.role === 'STUDENT');
        if (
          q &&
          !s.fullName.toLowerCase().includes(q) &&
          !s.studentCode.toLowerCase().includes(q) &&
          !s.email.toLowerCase().includes(q) &&
          !(linkedUser?.username.toLowerCase().includes(q) ?? false)
        ) {
          return false;
        }
        if (deptFilter !== 'ALL' && s.departmentId !== deptFilter) return false;
        if (semFilter !== 'ALL' && s.semester !== Number(semFilter)) return false;
        if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const cmp =
          sortField === 'semester'
            ? a.semester - b.semester
            : a[sortField].localeCompare(b[sortField]);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [scopedStudents, db.users, search, deptFilter, semFilter, statusFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (field: 'studentCode' | 'fullName' | 'semester') => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const openAddModal = () => {
    const nextNum = db.students.length + 1;
    const code = `STU-2026-${String(nextNum).padStart(3, '0')}`;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      studentCode: code,
      departmentId: db.departments[0]?.id ?? 'dept-cse',
    });
    setLoginUsername(code.toLowerCase());
    setLoginPassword('Password123!');
    setLoginActive(true);
    setAutoEnroll(true);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (stu: Student) => {
    const linkedUser = db.users.find((u) => u.linkedEntityId === stu.id && u.role === 'STUDENT');
    setEditingId(stu.id);
    const { id: _id, ...rest } = stu;
    setForm(rest);
    setLoginUsername(linkedUser?.username ?? buildUsernameFromEmail(stu.email, stu.studentCode));
    setLoginPassword(linkedUser?.password ?? 'Password123!');
    setLoginActive(linkedUser?.isActive ?? stu.status === 'Active');
    setAutoEnroll(false);
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentCode.trim() || !form.fullName.trim() || !form.email.trim()) {
      setFormError('Student ID, Full Name, and Email are required.');
      return;
    }
    if (!form.phone.trim() || !form.guardianName.trim() || !form.guardianPhone.trim()) {
      setFormError('Phone number and guardian contact details are required.');
      return;
    }
    if (!loginUsername.trim() || loginPassword.length < 6) {
      setFormError('Student login username and a password (min 6 characters) are required.');
      return;
    }
    upsertStudent(
      { ...form, id: editingId ?? undefined },
      { username: loginUsername.trim(), password: loginPassword, isActive: loginActive },
      autoEnroll
    );
    setFormOpen(false);
  };

  const handleExportCsv = () => {
    exportToCsv(
      'northbridge-students',
      ['Student ID', 'Full Name', 'Login Username', 'Email', 'Phone', 'Department', 'Program', 'Semester', 'Academic Year', 'Status'],
      filtered.map((s) => {
        const dept = db.departments.find((d) => d.id === s.departmentId);
        const linkedUser = db.users.find((u) => u.linkedEntityId === s.id && u.role === 'STUDENT');
        return [
          s.studentCode,
          s.fullName,
          linkedUser?.username ?? '',
          s.email,
          s.phone,
          dept?.code ?? '',
          s.program,
          s.semester,
          s.academicYear,
          s.status,
        ];
      })
    );
  };

  const statusTone = (status: StudentStatus) => {
    if (status === 'Active') return 'success';
    if (status === 'Graduated') return 'neutral';
    if (status === 'Suspended') return 'danger';
    return 'warning';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Student Directory
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdmin
              ? 'Manage student records, saved student login credentials, guardian contacts, and enrollment status.'
              : 'View student profiles, saved student login accounts, and course enrollment details.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isFaculty && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setFacultyScope('all');
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  facultyScope === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                All Students
              </button>
              <button
                type="button"
                onClick={() => {
                  setFacultyScope('courses');
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  facultyScope === 'courses' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                My Course Students
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Student
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by Student ID, name, username, or email..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setPage(1);
          }}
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

        <select
          value={semFilter}
          onChange={(e) => {
            setSemFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by semester"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-600"
        >
          <option value="ALL">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-600"
        >
          <option value="ALL">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
          <option value="Graduated">Graduated</option>
          <option value="Suspended">Suspended</option>
        </select>
      </div>

      {/* Table or Empty State */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-5 h-5" />}
          title="No matching students found"
          description="Try adjusting your department or semester filters, or register a new student record."
          actionLabel={isAdmin ? 'Add First Student' : undefined}
          onAction={isAdmin ? openAddModal : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('studentCode')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Student ID
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('fullName')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Student
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Login Account</th>
                  <th className="py-3 px-4">Department & Program</th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('semester')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                    >
                      Semester
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">Attendance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginated.map((stu) => {
                  const dept = db.departments.find((d) => d.id === stu.departmentId);
                  const att = calculateAttendanceStats(db.attendance, stu.id);
                  const linkedUser = db.users.find(
                    (u) => u.linkedEntityId === stu.id && u.role === 'STUDENT'
                  );
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap tabular-nums">
                        {stu.studentCode}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar src={stu.profilePhoto} name={stu.fullName} size="sm" />
                          <div>
                            <div className="font-semibold text-slate-900">{stu.fullName}</div>
                            <div className="text-slate-500">{stu.email}</div>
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
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{dept?.code ?? '—'}</div>
                        <div className="text-slate-500">{stu.program}</div>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                        Sem {stu.semester}
                      </td>
                      <td
                        className={`py-3 px-4 text-right tabular-nums font-medium ${
                          att.total > 0 && att.percentage < db.gradingConfig.attendanceThreshold
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {att.total > 0 ? `${att.percentage}%` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText tone={statusTone(stu.status)} label={stu.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingStudent(stu)}
                            title="View student profile"
                            aria-label={`View ${stu.fullName}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-indigo-800 hover:bg-indigo-50 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(stu)}
                                title="Edit student"
                                aria-label={`Edit ${stu.fullName}`}
                                className="p-1.5 rounded-md text-slate-500 hover:text-indigo-800 hover:bg-indigo-50 transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingStudent(stu)}
                                title="Delete student"
                                aria-label={`Delete ${stu.fullName}`}
                                className="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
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

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
              {filtered.length} students
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 border border-slate-200 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-medium"
              >
                Previous
              </button>
              <span className="tabular-nums font-medium text-slate-700">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 border border-slate-200 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-medium"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Student Record & Login' : 'Register New Student & Login'}
        subtitle="Academic profile, guardian contacts, and saved student portal login credentials."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Student ID *</label>
              <input
                type="text"
                required
                value={form.studentCode}
                onChange={(e) => setForm({ ...form, studentCode: e.target.value })}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as GenderOption })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-Binary">Non-Binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Graduated">Graduated</option>
                <option value="Suspended">Suspended</option>
              </select>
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Residential Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
              <input
                type="number"
                min={1}
                max={8}
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Academic Year</label>
              <input
                type="text"
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Program / Degree</label>
              <input
                type="text"
                value={form.program}
                onChange={(e) => setForm({ ...form, program: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Admission Date</label>
              <input
                type="date"
                value={form.admissionDate}
                onChange={(e) => setForm({ ...form, admissionDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Guardian Name *</label>
              <input
                type="text"
                required
                value={form.guardianName}
                onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Guardian Phone *</label>
              <input
                type="text"
                required
                value={form.guardianPhone}
                onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          {/* Saved Student Login Credentials */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <KeyRound className="w-3.5 h-3.5 text-indigo-700" />
                Saved Student Login Credentials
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
            {!editingId && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoEnroll}
                  onChange={(e) => setAutoEnroll(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-800"
                />
                Auto-enroll in matching department & semester courses
              </label>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Profile Photo URL (optional)
            </label>
            <input
              type="text"
              value={form.profilePhoto ?? ''}
              onChange={(e) => setForm({ ...form, profilePhoto: e.target.value })}
              placeholder="Leave blank to use monogram avatar"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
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
              {editingId ? 'Save Changes' : 'Create Student & Login'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Complete Student Profile View Modal */}
      <Modal
        open={Boolean(viewingStudent)}
        onClose={() => setViewingStudent(null)}
        title="Student Academic Profile & Login"
        maxWidth="max-w-2xl"
      >
        {viewingStudent && (() => {
          const dept = db.departments.find((d) => d.id === viewingStudent.departmentId);
          const stuEnrollments = db.enrollments.filter((e) => e.studentId === viewingStudent.id);
          const attStats = calculateAttendanceStats(db.attendance, viewingStudent.id);
          const stuMarks = db.marks.filter((m) => m.studentId === viewingStudent.id);
          const linkedUser = db.users.find(
            (u) => u.linkedEntityId === viewingStudent.id && u.role === 'STUDENT'
          );

          return (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Avatar src={viewingStudent.profilePhoto} name={viewingStudent.fullName} size="xl" />
                  <div>
                    <h3 className="text-lg font-display font-semibold text-slate-900">
                      {viewingStudent.fullName}
                    </h3>
                    <div className="text-xs text-slate-500 mt-1 font-mono">
                      {viewingStudent.studentCode} · {dept?.name ?? 'Department'}
                    </div>
                    <div className="mt-1.5">
                      <StatusText tone={statusTone(viewingStudent.status)} label={viewingStudent.status} />
                    </div>
                  </div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextStatus = viewingStudent.status === 'Active' ? 'Inactive' : 'Active';
                      toggleStudentStatus(viewingStudent.id, nextStatus);
                      setViewingStudent({ ...viewingStudent, status: nextStatus });
                    }}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
                  >
                    {viewingStudent.status === 'Active' ? 'Deactivate' : 'Activate'}
                  </button>
                )}
              </div>

              {/* Saved Student Login Box (visible inside Admin & Faculty Student section) */}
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
                    {linkedUser?.email ?? viewingStudent.email}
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

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 block">Program</span>
                  <span className="font-medium text-slate-900">{viewingStudent.program}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Semester & Year</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    Sem {viewingStudent.semester} · {viewingStudent.academicYear}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Overall Attendance</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {attStats.total > 0 ? `${attStats.percentage}% (${attStats.present}/${attStats.total})` : 'No sessions yet'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Email</span>
                  <span className="font-medium text-slate-900 break-all">{viewingStudent.email}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Phone</span>
                  <span className="font-medium text-slate-900 tabular-nums">{viewingStudent.phone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Date of Birth / Gender</span>
                  <span className="font-medium text-slate-900">
                    {viewingStudent.dateOfBirth} · {viewingStudent.gender}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-slate-400 block">Address</span>
                  <span className="font-medium text-slate-900">{viewingStudent.address || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Guardian Name</span>
                  <span className="font-medium text-slate-900">{viewingStudent.guardianName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Guardian Phone</span>
                  <span className="font-medium text-slate-900 tabular-nums">{viewingStudent.guardianPhone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Admission Date</span>
                  <span className="font-medium text-slate-900 tabular-nums">{viewingStudent.admissionDate}</span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-900 mb-2">
                  Enrolled Courses & Grades ({stuEnrollments.length})
                </h4>
                {stuEnrollments.length === 0 ? (
                  <p className="text-xs text-slate-500">Not enrolled in any courses yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {stuEnrollments.map((enr) => {
                      const crs = db.courses.find((c) => c.id === enr.courseId);
                      const mrk = stuMarks.find((m) => m.courseId === enr.courseId);
                      const sum = mrk ? calculateMarkSummary(mrk, db.gradingConfig) : null;
                      return (
                        <div key={enr.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-semibold text-slate-900">{crs?.courseCode}</span>
                            <span className="text-slate-600 ml-2">{crs?.courseName}</span>
                          </div>
                          <div className="tabular-nums font-medium text-slate-800">
                            {sum ? `${sum.percentage}% (${sum.grade})` : 'Pending'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingStudent)}
        title="Delete Student Record"
        message={`Are you sure you want to permanently remove ${deletingStudent?.fullName ?? ''} (${deletingStudent?.studentCode ?? ''}) and their login account? Associated enrollments, attendance, and marks will also be deleted.`}
        onCancel={() => setDeletingStudent(null)}
        onConfirm={() => {
          if (deletingStudent) deleteStudent(deletingStudent.id);
          setDeletingStudent(null);
        }}
      />
    </div>
  );
}
