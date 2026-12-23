import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Edit2, Eye, MinusCircle, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { Course } from '../../types/sms';
import { ConfirmDialog, EmptyState, Modal } from '../ui/CommonUI';

const EMPTY_COURSE: Omit<Course, 'id'> = {
  courseCode: '',
  courseName: '',
  departmentId: 'dept-cse',
  semester: 1,
  credits: 3,
  facultyId: '',
  academicYear: '2026-2027',
  description: '',
};

export function CoursesModule() {
  const {
    db,
    currentUser,
    upsertCourse,
    deleteCourse,
    addEnrollment,
    enrollSelfInCourse,
    dropSelfCourse,
    setActiveModule,
  } = useSms();
  const isAdmin = currentUser?.role === 'ADMIN';
  const isFaculty = currentUser?.role === 'FACULTY';
  const isStudent = currentUser?.role === 'STUDENT';

  const [studentView, setStudentView] = useState<'my' | 'catalog'>('my');
  const [facultyView, setFacultyView] = useState<'assigned' | 'catalog'>('assigned');

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [semFilter, setSemFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Course, 'id'>>(EMPTY_COURSE);

  const [viewingCourse, setViewingCourse] = useState<Course | null>(null);
  const [quickEnrollStudentId, setQuickEnrollStudentId] = useState('');
  const [deletingCourse, setDeletingCourse] = useState<Course | null>(null);

  const enrolledCourseIds = useMemo(() => {
    if (!isStudent || !currentUser?.linkedEntityId) return new Set<string>();
    return new Set(
      db.enrollments
        .filter((e) => e.studentId === currentUser.linkedEntityId && e.status === 'Enrolled')
        .map((e) => e.courseId)
    );
  }, [db.enrollments, isStudent, currentUser]);

  const assignedFacultyCourseCount = useMemo(() => {
    if (!isFaculty || !currentUser?.linkedEntityId) return 0;
    return db.courses.filter((c) => c.facultyId === currentUser.linkedEntityId).length;
  }, [db.courses, isFaculty, currentUser]);

  const scopedCourses = useMemo(() => {
    if (isAdmin) return db.courses;
    if (isFaculty) {
      if (facultyView === 'catalog') return db.courses;
      return db.courses.filter((c) => c.facultyId === currentUser?.linkedEntityId);
    }
    if (isStudent) {
      if (studentView === 'catalog') return db.courses;
      return db.courses.filter((c) => enrolledCourseIds.has(c.id));
    }
    return [];
  }, [db.courses, isAdmin, isFaculty, facultyView, isStudent, studentView, enrolledCourseIds, currentUser]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedCourses
      .filter((c) => {
        if (
          q &&
          !c.courseCode.toLowerCase().includes(q) &&
          !c.courseName.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (deptFilter !== 'ALL' && c.departmentId !== deptFilter) return false;
        if (semFilter !== 'ALL' && c.semester !== Number(semFilter)) return false;
        return true;
      })
      .sort((a, b) => a.semester - b.semester || a.courseCode.localeCompare(b.courseCode));
  }, [scopedCourses, search, deptFilter, semFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_COURSE,
      departmentId: db.departments[0]?.id ?? 'dept-cse',
    });
    setFormOpen(true);
  };

  const openEdit = (course: Course) => {
    setEditingId(course.id);
    const { id: _id, ...rest } = course;
    setForm({ ...rest, facultyId: rest.facultyId ?? '' });
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.courseCode.trim() || !form.courseName.trim()) return;
    upsertCourse({
      ...form,
      id: editingId ?? undefined,
      facultyId: form.facultyId || undefined,
    });
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            {isStudent
              ? studentView === 'catalog'
                ? 'Browse & Add Courses'
                : 'Enrolled Courses & Faculty'
              : isFaculty
                ? facultyView === 'catalog'
                  ? 'Institutional Course Catalog'
                  : 'Assigned Courses'
                : 'Course Catalog'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isStudent
              ? studentView === 'catalog'
                ? 'Explore all available courses across departments and add subjects directly to your semester schedule.'
                : 'View your active semester subjects, credit weights, and assigned course faculty.'
              : isFaculty
                ? facultyView === 'catalog'
                  ? 'Browse all semester 1–8 curriculum subjects across every academic department.'
                  : 'Courses assigned to you for instruction, attendance, and grading.'
                : 'Manage semester-wise curriculum subjects, credits, faculty assignments, and rosters.'}
          </p>
        </div>

        {isFaculty && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setFacultyView('assigned')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                facultyView === 'assigned' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Assigned to Me ({assignedFacultyCourseCount})
            </button>
            <button
              type="button"
              onClick={() => setFacultyView('catalog')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                facultyView === 'catalog' ? 'bg-indigo-800 text-white shadow-sm' : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              All Catalog ({db.courses.length})
            </button>
          </div>
        )}

        {isStudent && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setStudentView('my')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                studentView === 'my' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Courses ({enrolledCourseIds.size})
            </button>
            <button
              type="button"
              onClick={() => setStudentView('catalog')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                studentView === 'catalog' ? 'bg-indigo-800 text-white shadow-sm' : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Browse & Add Courses
            </button>
          </div>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Course
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by course code or title..."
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
          <select
            value={semFilter}
            onChange={(e) => setSemFilter(e.target.value)}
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSemFilter('ALL')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                semFilter === 'ALL'
                  ? 'bg-indigo-800 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({scopedCourses.filter((c) => deptFilter === 'ALL' || c.departmentId === deptFilter).length})
            </button>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => {
              const count = scopedCourses.filter(
                (c) => (deptFilter === 'ALL' || c.departmentId === deptFilter) && c.semester === s
              ).length;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSemFilter(String(s))}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors tabular-nums ${
                    semFilter === String(s)
                      ? 'bg-indigo-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sem {s} ({count})
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">
            Showing {filtered.length} of {scopedCourses.length} courses
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title={
            isStudent && studentView === 'my' && enrolledCourseIds.size === 0
              ? 'No enrolled courses yet'
              : 'No courses match your filters'
          }
          description={
            isStudent && studentView === 'my' && enrolledCourseIds.size === 0
              ? 'Browse the institutional catalog to enroll in your semester subjects.'
              : 'Adjust your department or semester filters, or add a new course.'
          }
          actionLabel={
            isStudent && studentView === 'my'
              ? 'Browse & Add Courses'
              : isFaculty && facultyView === 'assigned'
                ? 'Browse Full Catalog'
                : isAdmin
                  ? 'Create Course'
                  : undefined
          }
          onAction={
            isStudent && studentView === 'my'
              ? () => setStudentView('catalog')
              : isFaculty && facultyView === 'assigned'
                ? () => setFacultyView('catalog')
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
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Course Name</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4 text-right">Semester</th>
                  <th className="py-3 px-4 text-right">Credits</th>
                  <th className="py-3 px-4">Assigned Faculty</th>
                  <th className="py-3 px-4 text-right">Enrolled</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((course) => {
                  const dept = db.departments.find((d) => d.id === course.departmentId);
                  const fac = db.faculty.find((f) => f.id === course.facultyId);
                  const enrolledCount = db.enrollments.filter(
                    (e) => e.courseId === course.id && e.status === 'Enrolled'
                  ).length;

                  const isAlreadyEnrolled = enrolledCourseIds.has(course.id);

                  return (
                    <tr key={course.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-900 whitespace-nowrap">
                        {course.courseCode}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{course.courseName}</div>
                        <div className="text-slate-500 line-clamp-1 max-w-xs">{course.description}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{dept?.code ?? '—'}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">Sem {course.semester}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">{course.credits}</td>
                      <td className="py-3 px-4">
                        {fac ? (
                          <div>
                            <div className="font-medium text-slate-900">{fac.fullName}</div>
                            <div className="text-slate-500">{fac.email}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-800">
                        {enrolledCount}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setViewingCourse(course);
                              setQuickEnrollStudentId('');
                            }}
                            aria-label={`View ${course.courseCode}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-indigo-800 hover:bg-indigo-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isStudent && (
                            isAlreadyEnrolled ? (
                              <button
                                type="button"
                                onClick={() => dropSelfCourse(course.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-red-50 hover:text-red-700 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
                              >
                                {studentView === 'catalog' ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-700" />
                                    Enrolled · Drop
                                  </>
                                ) : (
                                  <>
                                    <MinusCircle className="w-3 h-3" />
                                    Drop
                                  </>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => enrollSelfInCourse(course.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-md transition-colors whitespace-nowrap"
                              >
                                <Plus className="w-3 h-3" />
                                Add Course
                              </button>
                            )
                          )}
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(course)}
                                aria-label={`Edit ${course.courseCode}`}
                                className="p-1.5 rounded-md text-slate-500 hover:text-indigo-800 hover:bg-indigo-50"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingCourse(course)}
                                aria-label={`Delete ${course.courseCode}`}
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
        </div>
      )}

      {/* Create / Edit Course Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Course' : 'Create Course'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Course Code *</label>
              <input
                type="text"
                required
                value={form.courseCode}
                onChange={(e) => setForm({ ...form, courseCode: e.target.value.toUpperCase() })}
                placeholder="e.g. CS401"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Course Name *</label>
              <input
                type="text"
                required
                value={form.courseName}
                onChange={(e) => setForm({ ...form, courseName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Credits</label>
              <input
                type="number"
                min={1}
                max={6}
                value={form.credits}
                onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Faculty</label>
              <select
                value={form.facultyId ?? ''}
                onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="">Unassigned</option>
                {db.faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} ({f.facultyCode})
                  </option>
                ))}
              </select>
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

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Syllabus Summary</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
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
              {editingId ? 'Save Changes' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Course Details & Roster Modal */}
      <Modal
        open={Boolean(viewingCourse)}
        onClose={() => setViewingCourse(null)}
        title={viewingCourse ? `${viewingCourse.courseCode} · ${viewingCourse.courseName}` : 'Course Details'}
      >
        {viewingCourse && (() => {
          const dept = db.departments.find((d) => d.id === viewingCourse.departmentId);
          const fac = db.faculty.find((f) => f.id === viewingCourse.facultyId);
          const enrolledList = db.enrollments
            .filter((e) => e.courseId === viewingCourse.id && e.status === 'Enrolled')
            .map((e) => db.students.find((s) => s.id === e.studentId))
            .filter(Boolean);

          const eligibleToEnroll = db.students.filter(
            (s) => s.status === 'Active' && !enrolledList.some((e) => e?.id === s.id)
          );

          return (
            <div className="space-y-5 text-xs">
              <p className="text-slate-600 leading-relaxed">{viewingCourse.description}</p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-200">
                <div>
                  <span className="text-slate-400 block">Department</span>
                  <span className="font-semibold text-slate-900">{dept?.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Semester</span>
                  <span className="font-semibold text-slate-900 tabular-nums">Sem {viewingCourse.semester}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Credits</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{viewingCourse.credits} Credits</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Academic Year</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{viewingCourse.academicYear}</span>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500 font-medium">Instructor</div>
                {fac ? (
                  <div className="mt-1">
                    <div className="font-semibold text-slate-900">{fac.fullName}</div>
                    <div className="text-slate-600">
                      {fac.designation} · {fac.email} · {fac.officeRoom}
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 text-slate-400">No instructor assigned</div>
                )}
              </div>

              {!isStudent && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-slate-900">
                      Enrolled Students ({enrolledList.length})
                    </h4>
                    {isFaculty && viewingCourse.facultyId === currentUser?.linkedEntityId && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = viewingCourse.id;
                            setViewingCourse(null);
                            setActiveModule('attendance', targetId);
                          }}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                        >
                          Mark Attendance
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = viewingCourse.id;
                            setViewingCourse(null);
                            setActiveModule('academics', targetId);
                          }}
                          className="px-2.5 py-1 text-[11px] font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-md transition-colors"
                        >
                          Open Gradebook
                        </button>
                      </div>
                    )}
                  </div>

                  {isAdmin && eligibleToEnroll.length > 0 && (
                    <div className="flex items-center gap-2 mb-3">
                      <select
                        value={quickEnrollStudentId}
                        onChange={(e) => setQuickEnrollStudentId(e.target.value)}
                        className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg bg-white text-xs"
                      >
                        <option value="">Select student to enroll...</option>
                        {eligibleToEnroll.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.studentCode} · {s.fullName} (Sem {s.semester})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!quickEnrollStudentId}
                        onClick={() => {
                          if (quickEnrollStudentId) {
                            addEnrollment(
                              quickEnrollStudentId,
                              viewingCourse.id,
                              viewingCourse.semester,
                              viewingCourse.academicYear
                            );
                            setQuickEnrollStudentId('');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-800 hover:bg-indigo-900 disabled:opacity-40 text-white font-medium rounded-lg whitespace-nowrap"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Enroll
                      </button>
                    </div>
                  )}

                  {enrolledList.length === 0 ? (
                    <p className="text-slate-500">No students enrolled yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-48 overflow-y-auto">
                      {enrolledList.map((stu) => (
                        <div key={stu!.id} className="px-3.5 py-2 flex items-center justify-between">
                          <span className="font-medium text-slate-900">{stu!.fullName}</span>
                          <span className="font-mono text-slate-500">{stu!.studentCode}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingCourse)}
        title="Delete Course"
        message={`Delete ${deletingCourse?.courseCode ?? ''} (${deletingCourse?.courseName ?? ''})? Enrollments, attendance, and timetable slots for this course will also be removed.`}
        onCancel={() => setDeletingCourse(null)}
        onConfirm={() => {
          if (deletingCourse) deleteCourse(deletingCourse.id);
          setDeletingCourse(null);
        }}
      />
    </div>
  );
}
