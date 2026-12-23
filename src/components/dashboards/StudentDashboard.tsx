import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Award, BookOpen, CalendarDays, ClipboardCheck } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { calculateAttendanceStats, calculateMarkSummary } from '../../services/smsDatabase';
import { Avatar } from '../ui/CommonUI';

export function StudentDashboard() {
  const { db, currentUser, setActiveModule } = useSms();

  const student = db.students.find((s) => s.id === currentUser?.linkedEntityId);
  const department = db.departments.find((d) => d.id === student?.departmentId);

  const enrollments = useMemo(
    () => db.enrollments.filter((e) => e.studentId === student?.id && e.status === 'Enrolled'),
    [db.enrollments, student?.id]
  );

  const overallAttendance = useMemo(() => {
    if (!student) return { present: 0, total: 0, percentage: 100 };
    return calculateAttendanceStats(db.attendance, student.id);
  }, [db.attendance, student]);

  const courseBreakdown = useMemo(() => {
    if (!student) return [];
    return enrollments.map((enr) => {
      const course = db.courses.find((c) => c.id === enr.courseId);
      const att = calculateAttendanceStats(db.attendance, student.id, enr.courseId);
      const mark = db.marks.find((m) => m.studentId === student.id && m.courseId === enr.courseId);
      const markSummary = mark ? calculateMarkSummary(mark, db.gradingConfig) : null;
      return {
        courseId: enr.courseId,
        code: course?.courseCode ?? 'CRS',
        name: course?.courseName ?? 'Course',
        attendancePct: att.percentage,
        scorePct: markSummary?.percentage ?? 0,
        grade: markSummary?.grade ?? 'Pending',
      };
    });
  }, [enrollments, db.courses, db.attendance, db.marks, db.gradingConfig, student]);

  const coursesBelowThreshold = courseBreakdown.filter(
    (c) => c.attendancePct < db.gradingConfig.attendanceThreshold
  );

  const gpaAverage = useMemo(() => {
    if (!student) return 0;
    const studentMarks = db.marks.filter((m) => m.studentId === student.id);
    if (studentMarks.length === 0) return 0;
    const totalPts = studentMarks.reduce(
      (sum, m) => sum + calculateMarkSummary(m, db.gradingConfig).gradePoints,
      0
    );
    return Math.round((totalPts / studentMarks.length) * 100) / 100;
  }, [db.marks, db.gradingConfig, student]);

  const upcomingSchedule = useMemo(() => {
    const enrolledIds = enrollments.map((e) => e.courseId);
    return db.timetable.filter((t) => enrolledIds.includes(t.courseId));
  }, [db.timetable, enrollments]);

  if (!student) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Student academic profile is not linked to this account.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Personal Student Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar src={student.profilePhoto ?? currentUser?.avatarUrl} name={student.fullName} size="xl" />
          <div>
            <h1 className="text-xl font-display font-semibold text-slate-900 tracking-tight">
              {student.fullName}
            </h1>
            <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-slate-700">{student.studentCode}</span>
              <span aria-hidden="true">·</span>
              <span>{department?.name ?? 'Department'}</span>
              <span aria-hidden="true">·</span>
              <span>{student.program}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Semester {student.semester}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('courses')}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Browse & Add Courses
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('academics')}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            View Report Card
          </button>
        </div>
      </div>

      {/* Attendance Warning Alert */}
      {(overallAttendance.percentage < db.gradingConfig.attendanceThreshold ||
        coursesBelowThreshold.length > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900">
            <div className="font-semibold">
              Attendance Warning: Below {db.gradingConfig.attendanceThreshold}% Minimum Requirement
            </div>
            <p className="mt-1 text-amber-800">
              {coursesBelowThreshold.length > 0
                ? `Your attendance is currently below ${db.gradingConfig.attendanceThreshold}% in ${coursesBelowThreshold
                    .map((c) => `${c.code} (${c.attendancePct}%)`)
                    .join(', ')}. Please consult your course faculty.`
                : `Your cumulative attendance is ${overallAttendance.percentage}%.`}
            </p>
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Current Semester</span>
            <CalendarDays className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            Sem {student.semester}
          </div>
          <div className="mt-2 text-xs text-slate-500">{student.academicYear}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Enrolled Courses</span>
            <BookOpen className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {enrollments.length}
          </div>
          <div className="mt-2 text-xs text-slate-500">Active semester load</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Overall Attendance</span>
            <ClipboardCheck className="w-4 h-4 text-indigo-700" />
          </div>
          <div
            className={`mt-2 text-3xl font-display font-semibold tabular-nums ${
              overallAttendance.percentage < db.gradingConfig.attendanceThreshold
                ? 'text-amber-700'
                : 'text-slate-900'
            }`}
          >
            {overallAttendance.percentage}%
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {overallAttendance.present} of {overallAttendance.total} classes attended
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Current GPA</span>
            <Award className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {gpaAverage.toFixed(2)}
          </div>
          <div className="mt-2 text-xs text-slate-500">Out of 4.00 scale</div>
        </div>
      </div>

      {/* Chart + Latest Marks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Course Attendance & Academic Progress</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dashed reference marks the {db.gradingConfig.attendanceThreshold}% attendance minimum
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseBreakdown} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${value}%`]}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <ReferenceLine y={db.gradingConfig.attendanceThreshold} stroke="#d97706" strokeDasharray="4 4" />
                <Bar dataKey="attendancePct" name="Attendance %" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="scorePct" name="Score %" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Latest Course Results</h2>
            <button
              type="button"
              onClick={() => setActiveModule('academics')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900"
            >
              Full Marks Sheet
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-2 pr-3">Course</th>
                  <th className="py-2 px-3 text-right">Attendance</th>
                  <th className="py-2 px-3 text-right">Score</th>
                  <th className="py-2 pl-3 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {courseBreakdown.map((item) => (
                  <tr key={item.courseId}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900">{item.code}</div>
                      <div className="text-slate-500 truncate max-w-[200px]">{item.name}</div>
                    </td>
                    <td
                      className={`py-3 px-3 text-right tabular-nums font-medium ${
                        item.attendancePct < db.gradingConfig.attendanceThreshold
                          ? 'text-amber-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {item.attendancePct}%
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                      {item.grade === 'Pending' ? '—' : `${item.scorePct}%`}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-indigo-800">{item.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Upcoming Timetable & Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Class Timetable</h2>
            <button
              type="button"
              onClick={() => setActiveModule('timetable')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900"
            >
              Weekly Grid
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {upcomingSchedule.slice(0, 5).map((slot) => {
              const crs = db.courses.find((c) => c.id === slot.courseId);
              const fac = db.faculty.find((f) => f.id === slot.facultyId);
              return (
                <div key={slot.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900">{crs?.courseCode}</span>
                    <span className="text-slate-600 ml-2">{crs?.courseName}</span>
                    <span className="text-slate-400 ml-2 hidden sm:inline">· {fac?.fullName}</span>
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
            <h2 className="text-sm font-semibold text-slate-900">Campus Announcements</h2>
            <button
              type="button"
              onClick={() => setActiveModule('announcements')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {db.announcements.slice(0, 3).map((ann) => (
              <div key={ann.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{ann.title}</span>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                    {new Date(ann.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{ann.content}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
