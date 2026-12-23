import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Award, BookOpen, ClipboardCheck, Users } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { calculateMarkSummary } from '../../services/smsDatabase';

export function FacultyDashboard() {
  const { db, currentUser, setActiveModule } = useSms();

  const facultyProfile = db.faculty.find((f) => f.id === currentUser?.linkedEntityId);

  const assignedCourses = useMemo(
    () => db.courses.filter((c) => c.facultyId === currentUser?.linkedEntityId),
    [db.courses, currentUser?.linkedEntityId]
  );

  const assignedCourseIds = useMemo(() => assignedCourses.map((c) => c.id), [assignedCourses]);

  const enrolledStudentIds = useMemo(() => {
    const ids = new Set<string>();
    db.enrollments
      .filter((e) => assignedCourseIds.includes(e.courseId) && e.status === 'Enrolled')
      .forEach((e) => ids.add(e.studentId));
    return Array.from(ids);
  }, [db.enrollments, assignedCourseIds]);

  // Pending marks entries (enrolled student-course pairs without a mark record)
  const pendingMarks = useMemo(() => {
    const pending: { studentId: string; studentName: string; studentCode: string; courseId: string; courseCode: string; courseName: string }[] = [];
    db.enrollments
      .filter((e) => assignedCourseIds.includes(e.courseId) && e.status === 'Enrolled')
      .forEach((enr) => {
        const hasMark = db.marks.some(
          (m) => m.studentId === enr.studentId && m.courseId === enr.courseId
        );
        if (!hasMark) {
          const stu = db.students.find((s) => s.id === enr.studentId);
          const crs = db.courses.find((c) => c.id === enr.courseId);
          if (stu && crs) {
            pending.push({
              studentId: stu.id,
              studentName: stu.fullName,
              studentCode: stu.studentCode,
              courseId: crs.id,
              courseCode: crs.courseCode,
              courseName: crs.courseName,
            });
          }
        }
      });
    return pending;
  }, [db.enrollments, db.marks, db.students, db.courses, assignedCourseIds]);

  const todaySessions = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return db.attendance.filter(
      (a) => assignedCourseIds.includes(a.courseId) && a.date === todayStr
    ).length;
  }, [db.attendance, assignedCourseIds]);

  const coursePerformanceData = useMemo(() => {
    return assignedCourses.map((course) => {
      const courseMarks = db.marks.filter((m) => m.courseId === course.id);
      const avgScore =
        courseMarks.length > 0
          ? Math.round(
              (courseMarks.reduce((acc, m) => acc + calculateMarkSummary(m, db.gradingConfig).percentage, 0) /
                courseMarks.length) *
                10
            ) / 10
          : 0;

      const courseAttendance = db.attendance.filter((a) => a.courseId === course.id);
      const presentCount = courseAttendance.filter((a) => a.status === 'Present').length;
      const attRate =
        courseAttendance.length > 0 ? Math.round((presentCount / courseAttendance.length) * 1000) / 10 : 100;

      return {
        code: course.courseCode,
        avgScore,
        attendanceRate: attRate,
      };
    });
  }, [assignedCourses, db.marks, db.attendance, db.gradingConfig]);

  const facultySchedule = db.timetable.filter((t) => t.facultyId === currentUser?.linkedEntityId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Faculty Workspace
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {facultyProfile
              ? `${facultyProfile.facultyCode} · ${facultyProfile.designation} · ${facultyProfile.officeRoom}`
              : currentUser?.fullName}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('attendance')}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Mark Attendance
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('academics')}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Enter Marks
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Assigned Courses</span>
            <BookOpen className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {assignedCourses.length}
          </div>
          <div className="mt-2 text-xs text-slate-500">Active this semester</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Enrolled Students</span>
            <Users className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {enrolledStudentIds.length}
          </div>
          <div className="mt-2 text-xs text-slate-500">Unique students across courses</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Today’s Attendance</span>
            <ClipboardCheck className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {todaySessions}
          </div>
          <div className="mt-2 text-xs text-slate-500">Records logged today</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Pending Marks Entry</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {pendingMarks.length}
          </div>
          <div className="mt-2 text-xs text-slate-500">Awaiting evaluation entry</div>
        </div>
      </div>

      {/* Main Analytics & Pending Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Course Attendance & Performance</h2>
            <p className="text-xs text-slate-500 mt-0.5">Average student score % and attendance rate by course</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coursePerformanceData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${value}%`]}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="attendanceRate" name="Attendance %" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgScore" name="Avg Score %" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pending Marks Queue</h2>
              <p className="text-xs text-slate-500 mt-0.5">Students missing marks in your courses</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('academics')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
            >
              Open Gradebook
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {pendingMarks.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-8">
              All enrolled students have recorded marks.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingMarks.slice(0, 5).map((item) => (
                <div key={`${item.courseId}-${item.studentId}`} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{item.studentName}</div>
                    <div className="text-xs text-slate-500 truncate font-mono">
                      {item.studentCode} · {item.courseCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModule('academics', item.courseId)}
                    className="px-3 py-1.5 text-xs font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    Enter Marks
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Teaching Schedule & Recent Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Weekly Teaching Schedule</h2>
            <button
              type="button"
              onClick={() => setActiveModule('timetable')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900"
            >
              Full Timetable
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {facultySchedule.map((slot) => {
              const crs = db.courses.find((c) => c.id === slot.courseId);
              return (
                <div key={slot.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900">{crs?.courseCode}</span>
                    <span className="text-slate-600 ml-2">{crs?.courseName}</span>
                  </div>
                  <div className="text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                    {slot.dayOfWeek} · {slot.startTime}–{slot.endTime} · {slot.classroom}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Recent Announcements</h2>
            <button
              type="button"
              onClick={() => setActiveModule('announcements')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900"
            >
              Publish Notice
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {db.announcements.slice(0, 3).map((ann) => (
              <div key={ann.id} className="py-3">
                <div className="text-xs font-semibold text-slate-900">{ann.title}</div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{ann.content}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
