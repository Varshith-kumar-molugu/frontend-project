import React, { useMemo, useState } from 'react';
import { CalendarDays, Edit2, Plus, Trash2 } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { DayOfWeek, TimetableSlot } from '../../types/sms';
import { ConfirmDialog, EmptyState, Modal } from '../ui/CommonUI';

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export function TimetableModule() {
  const { db, currentUser, upsertTimetableSlot, deleteTimetableSlot, setActiveModule } = useSms();
  const isAdmin = currentUser?.role === 'ADMIN';
  const isFaculty = currentUser?.role === 'FACULTY';
  const isStudent = currentUser?.role === 'STUDENT';

  const [deptFilter, setDeptFilter] = useState('ALL');
  const [semFilter, setSemFilter] = useState('ALL');
  const [scopeMode, setScopeMode] = useState<'mine' | 'all'>(isAdmin ? 'all' : 'mine');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<TimetableSlot, 'id'>>({
    courseId: db.courses[0]?.id ?? '',
    facultyId: db.faculty[0]?.id ?? '',
    departmentId: db.departments[0]?.id ?? 'dept-cse',
    semester: 5,
    dayOfWeek: 'Monday',
    startTime: '09:00',
    endTime: '10:30',
    classroom: 'Turing 101',
  });
  const [deletingSlot, setDeletingSlot] = useState<TimetableSlot | null>(null);

  const slots = useMemo(() => {
    const enrolledCourseIds =
      isStudent && currentUser?.linkedEntityId
        ? db.enrollments
            .filter((e) => e.studentId === currentUser.linkedEntityId && e.status === 'Enrolled')
            .map((e) => e.courseId)
        : [];

    return db.timetable.filter((slot) => {
      if (scopeMode === 'mine') {
        if (isFaculty && slot.facultyId !== currentUser?.linkedEntityId) return false;
        if (isStudent && !enrolledCourseIds.includes(slot.courseId)) return false;
      }
      if (deptFilter !== 'ALL' && slot.departmentId !== deptFilter) return false;
      if (semFilter !== 'ALL' && slot.semester !== Number(semFilter)) return false;
      return true;
    });
  }, [db.timetable, db.enrollments, scopeMode, isFaculty, isStudent, currentUser, deptFilter, semFilter]);

  const openAdd = () => {
    setEditingId(null);
    const firstCourse = db.courses[0];
    setForm({
      courseId: firstCourse?.id ?? '',
      facultyId: firstCourse?.facultyId ?? db.faculty[0]?.id ?? '',
      departmentId: firstCourse?.departmentId ?? db.departments[0]?.id ?? 'dept-cse',
      semester: firstCourse?.semester ?? 5,
      dayOfWeek: 'Monday',
      startTime: '09:00',
      endTime: '10:30',
      classroom: 'Turing 101',
    });
    setFormOpen(true);
  };

  const openEdit = (slot: TimetableSlot) => {
    setEditingId(slot.id);
    const { id: _id, ...rest } = slot;
    setForm(rest);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.courseId || !form.classroom.trim()) return;
    upsertTimetableSlot({ ...form, id: editingId ?? undefined });
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Weekly Class Timetable
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isStudent
              ? 'Automatically built from your enrolled courses across Monday–Friday.'
              : 'Scheduled lectures, laboratories, classrooms, and assigned instructors across Monday–Friday.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!isAdmin && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => setScopeMode('mine')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  scopeMode === 'mine' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                My Schedule
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  scopeMode === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                All Classes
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
              Add Class Slot
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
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
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
        >
          <option value="ALL">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>
      </div>

      {slots.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="w-5 h-5" />}
          title={isStudent && scopeMode === 'mine' ? 'No classes in your timetable yet' : 'No scheduled classes found'}
          description={
            isStudent && scopeMode === 'mine'
              ? 'Add courses to your semester schedule and your weekly timetable will populate automatically.'
              : 'No timetable entries match the selected filters.'
          }
          actionLabel={isStudent && scopeMode === 'mine' ? 'Browse & Add Courses' : isAdmin ? 'Add Class Slot' : undefined}
          onAction={isStudent && scopeMode === 'mine' ? () => setActiveModule('courses') : isAdmin ? openAdd : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {DAYS.map((day) => {
            const daySlots = slots
              .filter((s) => s.dayOfWeek === day)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <div key={day} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">{day}</span>
                  <span className="text-[11px] text-slate-500 tabular-nums">{daySlots.length}</span>
                </div>
                <div className="p-3 space-y-2.5 flex-1">
                  {daySlots.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">No classes</div>
                  ) : (
                    daySlots.map((slot) => {
                      const crs = db.courses.find((c) => c.id === slot.courseId);
                      const fac = db.faculty.find((f) => f.id === slot.facultyId);
                      return (
                        <div
                          key={slot.id}
                          className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono font-semibold text-indigo-900">
                              {crs?.courseCode ?? 'CRS'}
                            </span>
                            {isAdmin && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEdit(slot)}
                                  aria-label="Edit slot"
                                  className="p-1 text-slate-400 hover:text-indigo-800"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingSlot(slot)}
                                  aria-label="Delete slot"
                                  className="p-1 text-slate-400 hover:text-red-700"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="font-semibold text-slate-900 leading-snug">
                            {crs?.courseName}
                          </div>
                          <div className="text-slate-600 tabular-nums font-mono text-[11px]">
                            {slot.startTime} – {slot.endTime}
                          </div>
                          <div className="text-slate-500 text-[11px]">
                            {slot.classroom} · Sem {slot.semester}
                          </div>
                          <div className="text-slate-500 text-[11px] truncate">
                            {fac?.fullName ?? 'TBA'}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Timetable Slot' : 'Add Timetable Slot'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Course</label>
            <select
              value={form.courseId}
              onChange={(e) => {
                const crs = db.courses.find((c) => c.id === e.target.value);
                setForm({
                  ...form,
                  courseId: e.target.value,
                  facultyId: crs?.facultyId ?? form.facultyId,
                  departmentId: crs?.departmentId ?? form.departmentId,
                  semester: crs?.semester ?? form.semester,
                });
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {db.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseCode} · {c.courseName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Faculty</label>
              <select
                value={form.facultyId}
                onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {db.faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Day of Week</label>
              <select
                value={form.dayOfWeek}
                onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value as DayOfWeek })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Classroom *</label>
              <input
                type="text"
                required
                value={form.classroom}
                onChange={(e) => setForm({ ...form, classroom: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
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
              {editingId ? 'Save Changes' : 'Add Slot'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingSlot)}
        title="Remove Timetable Slot"
        message="Remove this scheduled class session from the weekly timetable?"
        confirmLabel="Remove Slot"
        onCancel={() => setDeletingSlot(null)}
        onConfirm={() => {
          if (deletingSlot) deleteTimetableSlot(deletingSlot.id);
          setDeletingSlot(null);
        }}
      />
    </div>
  );
}
