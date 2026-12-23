import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { ConfirmDialog, EmptyState, Modal, StatusText } from '../ui/CommonUI';

export function EnrollmentModule() {
  const { db, addEnrollment, removeEnrollment } = useSms();

  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [studentId, setStudentId] = useState(db.students[0]?.id ?? '');
  const [courseId, setCourseId] = useState(db.courses[0]?.id ?? '');
  const [semester, setSemester] = useState(5);
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [deletingEnrollmentId, setDeletingEnrollmentId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.enrollments.filter((enr) => {
      if (courseFilter !== 'ALL' && enr.courseId !== courseFilter) return false;
      const stu = db.students.find((s) => s.id === enr.studentId);
      const crs = db.courses.find((c) => c.id === enr.courseId);
      if (q) {
        const stuMatch =
          stu?.fullName.toLowerCase().includes(q) || stu?.studentCode.toLowerCase().includes(q);
        const crsMatch =
          crs?.courseCode.toLowerCase().includes(q) || crs?.courseName.toLowerCase().includes(q);
        if (!stuMatch && !crsMatch) return false;
      }
      return true;
    });
  }, [db.enrollments, db.students, db.courses, search, courseFilter]);

  const handleEnroll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !courseId) return;
    const ok = addEnrollment(studentId, courseId, semester, academicYear);
    if (ok) {
      setModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Course Enrollment
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Register students into semester courses and manage active course rosters.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setStudentId(db.students[0]?.id ?? '');
            setCourseId(db.courses[0]?.id ?? '');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Enroll Student
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student ID, name, or course code..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          aria-label="Filter by course"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-600"
        >
          <option value="ALL">All Courses</option>
          {db.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.courseCode} · {c.courseName}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="w-5 h-5" />}
          title="No enrollments found"
          description="Enroll students into courses to enable attendance tracking and grade entry."
          actionLabel="Enroll Student"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-4 text-right">Semester</th>
                  <th className="py-3 px-4">Academic Year</th>
                  <th className="py-3 px-4">Enrolled Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((enr) => {
                  const stu = db.students.find((s) => s.id === enr.studentId);
                  const crs = db.courses.find((c) => c.id === enr.courseId);
                  return (
                    <tr key={enr.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{stu?.fullName ?? 'Unknown'}</div>
                        <div className="font-mono text-slate-500">{stu?.studentCode}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-indigo-900">{crs?.courseCode}</div>
                        <div className="text-slate-600">{crs?.courseName}</div>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                        Sem {enr.semester}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700">{enr.academicYear}</td>
                      <td className="py-3 px-4 tabular-nums text-slate-500">{enr.enrolledDate}</td>
                      <td className="py-3 px-4">
                        <StatusText tone="success" label={enr.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setDeletingEnrollmentId(enr.id)}
                          aria-label="Remove enrollment"
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Enroll Student in Course"
      >
        <form onSubmit={handleEnroll} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {db.students
                .filter((s) => s.status === 'Active')
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.studentCode} · {s.fullName} (Sem {s.semester})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Course</label>
            <select
              value={courseId}
              onChange={(e) => {
                const nextId = e.target.value;
                setCourseId(nextId);
                const crs = db.courses.find((c) => c.id === nextId);
                if (crs) setSemester(crs.semester);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {db.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseCode} · {c.courseName} (Sem {c.semester})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
              <input
                type="number"
                min={1}
                max={8}
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Academic Year</label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg"
            >
              Confirm Enrollment
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingEnrollmentId)}
        title="Remove Course Enrollment"
        message="Remove this student from the course roster? Existing attendance and marks history will remain unless deleted."
        confirmLabel="Remove Enrollment"
        onCancel={() => setDeletingEnrollmentId(null)}
        onConfirm={() => {
          if (deletingEnrollmentId) removeEnrollment(deletingEnrollmentId);
          setDeletingEnrollmentId(null);
        }}
      />
    </div>
  );
}
