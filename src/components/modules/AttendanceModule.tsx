import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, ClipboardCheck, Download, Info } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { calculateAttendanceStats } from '../../services/smsDatabase';
import { AttendanceStatus } from '../../types/sms';
import { exportToCsv } from '../../utils/exportUtils';
import { EmptyState, StatusText } from '../ui/CommonUI';

export function AttendanceModule() {
  const { db, currentUser, saveAttendanceBatch, setActiveModule, focusedCourseId, setFocusedCourseId } = useSms();
  const isStudent = currentUser?.role === 'STUDENT';
  const isFaculty = currentUser?.role === 'FACULTY';
  const isAdmin = currentUser?.role === 'ADMIN';

  const permittedCourses = useMemo(() => {
    if (isAdmin) return db.courses;
    if (isFaculty) {
      return db.courses.filter((c) => c.facultyId === currentUser?.linkedEntityId);
    }
    if (isStudent) {
      const enrolledIds = db.enrollments
        .filter((e) => e.studentId === currentUser?.linkedEntityId && e.status === 'Enrolled')
        .map((e) => e.courseId);
      return db.courses.filter((c) => enrolledIds.includes(c.id));
    }
    return [];
  }, [db.courses, db.enrollments, isAdmin, isFaculty, isStudent, currentUser]);

  // Only Faculty can mark attendance; Admin defaults strictly to read-only statistics
  const [tab, setTab] = useState<'mark' | 'history'>(isFaculty ? 'mark' : 'history');
  const [selectedSem, setSelectedSem] = useState<string>('ALL');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    focusedCourseId && permittedCourses.some((c) => c.id === focusedCourseId)
      ? focusedCourseId
      : permittedCourses[0]?.id ?? ''
  );
  const [studentCourseFilter, setStudentCourseFilter] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isFaculty && tab === 'mark') {
      setTab('history');
    }
  }, [isFaculty, tab]);

  const filteredCourses = useMemo(() => {
    return permittedCourses.filter((c) => selectedSem === 'ALL' || c.semester === Number(selectedSem));
  }, [permittedCourses, selectedSem]);

  useEffect(() => {
    if (focusedCourseId && permittedCourses.some((c) => c.id === focusedCourseId)) {
      setSelectedSem('ALL');
      setSelectedCourseId(focusedCourseId);
      setFocusedCourseId(null);
      return;
    }
    if (!filteredCourses.some((c) => c.id === selectedCourseId)) {
      setSelectedCourseId(filteredCourses[0]?.id ?? '');
    }
  }, [filteredCourses, selectedCourseId, focusedCourseId, permittedCourses, setFocusedCourseId]);

  const enrolledStudents = useMemo(() => {
    if (!selectedCourseId) return [];
    const stuIds = db.enrollments
      .filter((e) => e.courseId === selectedCourseId && e.status === 'Enrolled')
      .map((e) => e.studentId);
    return db.students.filter((s) => stuIds.includes(s.id));
  }, [db.enrollments, db.students, selectedCourseId]);

  useEffect(() => {
    if (!selectedCourseId || !selectedDate) return;
    const nextStatuses: Record<string, AttendanceStatus> = {};
    const nextRemarks: Record<string, string> = {};
    enrolledStudents.forEach((stu) => {
      const existing = db.attendance.find(
        (a) => a.courseId === selectedCourseId && a.date === selectedDate && a.studentId === stu.id
      );
      nextStatuses[stu.id] = existing?.status ?? 'Present';
      nextRemarks[stu.id] = existing?.remarks ?? '';
    });
    setDraftStatuses(nextStatuses);
    setDraftRemarks(nextRemarks);
  }, [selectedCourseId, selectedDate, enrolledStudents, db.attendance]);

  const handleMarkAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    enrolledStudents.forEach((s) => {
      next[s.id] = 'Present';
    });
    setDraftStatuses(next);
  };

  const handleSaveAttendance = () => {
    if (!isFaculty || !selectedCourseId || enrolledStudents.length === 0) return;
    saveAttendanceBatch(
      selectedCourseId,
      selectedDate,
      enrolledStudents.map((s) => ({
        studentId: s.id,
        status: draftStatuses[s.id] ?? 'Present',
        remarks: draftRemarks[s.id] || undefined,
      }))
    );
  };

  // Student-only read view
  if (isStudent && currentUser?.linkedEntityId) {
    const studentId = currentUser.linkedEntityId;
    const overall = calculateAttendanceStats(db.attendance, studentId);
    const courseSummaries = permittedCourses.map((crs) => ({
      course: crs,
      stats: calculateAttendanceStats(db.attendance, studentId, crs.id),
    }));
    const lowCourses = courseSummaries.filter(
      (item) => item.stats.total > 0 && item.stats.percentage < db.gradingConfig.attendanceThreshold
    );

    const history = db.attendance
      .filter((a) => a.studentId === studentId && (studentCourseFilter === '' || a.courseId === studentCourseFilter))
      .sort((a, b) => b.date.localeCompare(a.date));

    const overallIsLow =
      overall.total > 0 && overall.percentage < db.gradingConfig.attendanceThreshold;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
              My Attendance Record
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Overall and course-wise attendance percentage marked by your faculty, plus session history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('courses')}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Manage Courses ({permittedCourses.length})
          </button>
        </div>

        {/* Overall Attendance Percentage Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <span className="text-xs font-medium text-slate-500">Overall Attendance Percentage</span>
            <div
              className={`mt-1.5 text-3xl font-display font-semibold tabular-nums ${
                overallIsLow ? 'text-amber-700' : 'text-indigo-900'
              }`}
            >
              {overall.percentage}%
            </div>
            <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {overall.total > 0
                ? `${overall.present} of ${overall.total} sessions attended`
                : 'No sessions conducted yet · Standing 100%'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <span className="text-xs font-medium text-slate-500">Session Breakdown</span>
            <div className="mt-1.5 text-2xl font-display font-semibold text-slate-900 tabular-nums">
              {overall.total} <span className="text-sm font-normal text-slate-500">conducted</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {overall.present} present · {overall.absent} absent · {overall.leave} leave
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <span className="text-xs font-medium text-slate-500">Minimum Required</span>
            <div className="mt-1.5 text-2xl font-display font-semibold text-slate-900 tabular-nums">
              {db.gradingConfig.attendanceThreshold}%
            </div>
            <div className="mt-1.5 text-xs">
              {overallIsLow ? (
                <StatusText tone="warning" label="Below Policy Threshold" />
              ) : (
                <StatusText tone="success" label="Compliant Standing" />
              )}
            </div>
          </div>
        </div>

        {(overallIsLow || lowCourses.length > 0) && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <div className="font-semibold">
                Attendance Below {db.gradingConfig.attendanceThreshold}% Policy Threshold
              </div>
              <p className="mt-1 text-amber-800">
                {lowCourses.length > 0
                  ? `Attention needed in: ${lowCourses
                      .map((c) => `${c.course.courseCode} (${c.stats.percentage}%)`)
                      .join(', ')}.`
                  : `Overall attendance is ${overall.percentage}%.`}
              </p>
            </div>
          </div>
        )}

        {courseSummaries.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="w-5 h-5" />}
            title="No enrolled courses yet"
            description="Enroll in semester courses first to track your course-wise attendance percentage."
            actionLabel="Browse & Add Courses"
            onAction={() => setActiveModule('courses')}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {courseSummaries.map(({ course, stats }) => {
              const isLow = stats.total > 0 && stats.percentage < db.gradingConfig.attendanceThreshold;
              return (
                <div key={course.id} className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-mono font-semibold text-indigo-800">{course.courseCode}</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">{course.courseName}</div>
                  <div
                    className={`mt-3 text-2xl font-display font-semibold tabular-nums ${
                      isLow ? 'text-amber-700' : 'text-slate-900'
                    }`}
                  >
                    {stats.percentage}%
                  </div>
                  <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    {stats.total > 0
                      ? `${stats.present} present · ${stats.absent} absent · ${stats.leave} leave`
                      : 'No sessions marked yet'}
                  </div>
                  {isLow && (
                    <div className="mt-2">
                      <StatusText tone="warning" label={`Below ${db.gradingConfig.attendanceThreshold}%`} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Session Attendance History</h2>
            <select
              value={studentCourseFilter}
              onChange={(e) => setStudentCourseFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="">All Enrolled Courses</option>
              {permittedCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseCode} · {c.courseName}
                </option>
              ))}
            </select>
          </div>

          {history.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No attendance sessions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {history.map((rec) => {
                    const crs = db.courses.find((c) => c.id === rec.courseId);
                    const tone =
                      rec.status === 'Present' ? 'success' : rec.status === 'Leave' ? 'warning' : 'danger';
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700">{rec.date}</td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-900">{crs?.courseCode}</span>
                          <span className="text-slate-600 ml-2">{crs?.courseName}</span>
                        </td>
                        <td className="py-3 px-4">
                          <StatusText tone={tone} label={rec.status} />
                        </td>
                        <td className="py-3 px-4 text-slate-500">{rec.remarks || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  const selectedCourse = db.courses.find((c) => c.id === selectedCourseId);
  const courseAttendanceRecords = useMemo(
    () =>
      db.attendance
        .filter((a) => a.courseId === selectedCourseId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.attendance, selectedCourseId]
  );
  const recordedDates = useMemo(
    () => Array.from(new Set(courseAttendanceRecords.map((a) => a.date))).slice(0, 8),
    [courseAttendanceRecords]
  );
  const courseAvgAttendance = useMemo(() => {
    if (courseAttendanceRecords.length === 0) return 100;
    const present = courseAttendanceRecords.filter((a) => a.status === 'Present').length;
    return Math.round((present / courseAttendanceRecords.length) * 1000) / 10;
  }, [courseAttendanceRecords]);
  const belowThresholdCount = useMemo(
    () =>
      enrolledStudents.filter((stu) => {
        const stats = calculateAttendanceStats(db.attendance, stu.id, selectedCourseId);
        return stats.total > 0 && stats.percentage < db.gradingConfig.attendanceThreshold;
      }).length,
    [enrolledStudents, db.attendance, selectedCourseId, db.gradingConfig.attendanceThreshold]
  );
  const existingSessionMarked = enrolledStudents.some((s) =>
    db.attendance.some(
      (a) => a.courseId === selectedCourseId && a.date === selectedDate && a.studentId === s.id
    )
  );

  const exportCourseAttendanceCsv = () => {
    if (!selectedCourse) return;
    exportToCsv(
      `attendance-${selectedCourse.courseCode}`,
      ['Student ID', 'Student Name', 'Present', 'Absent', 'Leave', 'Total Classes', 'Attendance %', 'Status'],
      enrolledStudents.map((stu) => {
        const stats = calculateAttendanceStats(db.attendance, stu.id, selectedCourse.id);
        return [
          stu.studentCode,
          stu.fullName,
          stats.present,
          stats.absent,
          stats.leave,
          stats.total,
          `${stats.percentage}%`,
          stats.total > 0 && stats.percentage < db.gradingConfig.attendanceThreshold ? 'Below 75% Warning' : 'Nominal',
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            {isAdmin ? 'Attendance Monitoring' : 'Attendance Management'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdmin
              ? `Monitor course-level student attendance statistics and ${db.gradingConfig.attendanceThreshold}% compliance across departments.`
              : `Record daily class attendance, update past sessions, and monitor students below ${db.gradingConfig.attendanceThreshold}%.`}
          </p>
        </div>

        {/* Segmented Control (Mark tab strictly available for Faculty only) */}
        {isFaculty && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTab('mark')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'mark' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mark Attendance
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Attendance Statistics
            </button>
          </div>
        )}
      </div>

      {isAdmin && (
        <div className="bg-slate-100 border border-slate-200 rounded-xl p-3.5 flex items-center gap-3 text-xs text-slate-700">
          <Info className="w-4 h-4 text-indigo-700 shrink-0" />
          <span>
            Attendance is marked exclusively by course Faculty. Administrators have read-only monitoring and report export access.
          </span>
        </div>
      )}

      {/* Course & Date Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Semester Filter</label>
            <select
              value={selectedSem}
              onChange={(e) => setSelectedSem(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="ALL">All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Select Course</label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 font-medium"
            >
              {filteredCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseCode} · {c.courseName} (Sem {c.semester})
                </option>
              ))}
            </select>
          </div>

          {isFaculty && tab === 'mark' ? (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Session Date</label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 font-mono"
                />
              </div>
            </div>
          ) : (
            <div className="flex items-end justify-end">
              <button
                type="button"
                onClick={exportCourseAttendanceCsv}
                disabled={!selectedCourse || enrolledStudents.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export Course Attendance CSV
              </button>
            </div>
          )}
        </div>

        {selectedCourse && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 text-slate-600 tabular-nums">
              <span>
                Course Rate: <strong className="text-slate-900">{courseAttendanceRecords.length > 0 ? `${courseAvgAttendance}%` : '—'}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Logged Records: <strong className="text-slate-900">{courseAttendanceRecords.length}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Below {db.gradingConfig.attendanceThreshold}%: <strong className={belowThresholdCount > 0 ? 'text-amber-700' : 'text-slate-900'}>{belowThresholdCount}</strong>
              </span>
            </div>
            {isFaculty && tab === 'mark' && recordedDates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400">Recorded Dates:</span>
                {recordedDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`px-2 py-0.5 rounded font-mono transition-colors ${
                      selectedDate === d
                        ? 'bg-indigo-800 text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {!selectedCourseId || enrolledStudents.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="w-5 h-5" />}
          title="No enrolled students in this course"
          description="Select another course or enroll students first."
        />
      ) : isFaculty && tab === 'mark' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-900">{selectedCourse?.courseCode}</span> ·{' '}
              <span className="tabular-nums">{enrolledStudents.length} enrolled students</span>
              {existingSessionMarked && (
                <span className="ml-2 text-indigo-700 font-medium">
                  (Editing existing record for {selectedDate})
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={exportCourseAttendanceCsv}
                disabled={!selectedCourse || enrolledStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={handleSaveAttendance}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Save Attendance
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Student ID</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4 text-right">Current %</th>
                  <th className="py-3 px-4">Attendance Status</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {enrolledStudents.map((stu) => {
                  const curStatus = draftStatuses[stu.id] ?? 'Present';
                  const stats = calculateAttendanceStats(db.attendance, stu.id, selectedCourseId);
                  const belowThreshold = stats.total > 0 && stats.percentage < db.gradingConfig.attendanceThreshold;
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                        {stu.studentCode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {stu.fullName}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span className={belowThreshold ? 'text-amber-700 font-semibold' : 'text-slate-600'}>
                          {stats.total > 0 ? `${stats.percentage}%` : '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                          {(['Present', 'Absent', 'Leave'] as AttendanceStatus[]).map((option) => {
                            const active = curStatus === option;
                            const activeStyle =
                              option === 'Present'
                                ? 'bg-emerald-700 text-white'
                                : option === 'Absent'
                                  ? 'bg-red-600 text-white'
                                  : 'bg-amber-600 text-white';
                            return (
                              <button
                                key={option}
                                type="button"
                                onClick={() =>
                                  setDraftStatuses((prev) => ({ ...prev, [stu.id]: option }))
                                }
                                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                                  active ? activeStyle : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {option}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={draftRemarks[stu.id] ?? ''}
                          onChange={(e) =>
                            setDraftRemarks((prev) => ({ ...prev, [stu.id]: e.target.value }))
                          }
                          placeholder="Optional note..."
                          className="w-full max-w-[200px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Student ID</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4 text-right">Present</th>
                    <th className="py-3 px-4 text-right">Absent</th>
                    <th className="py-3 px-4 text-right">Leave</th>
                    <th className="py-3 px-4 text-right">Conducted</th>
                    <th className="py-3 px-4 text-right">Attendance %</th>
                    <th className="py-3 px-4">Compliance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {enrolledStudents.map((stu) => {
                    const stats = calculateAttendanceStats(db.attendance, stu.id, selectedCourseId);
                    const isLow = stats.total > 0 && stats.percentage < db.gradingConfig.attendanceThreshold;
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-mono text-slate-700">{stu.studentCode}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{stu.fullName}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-700 font-medium">{stats.present}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-red-700">{stats.absent}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-amber-700">{stats.leave}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">{stats.total}</td>
                        <td className={`py-3 px-4 text-right tabular-nums font-semibold ${isLow ? 'text-amber-700' : 'text-slate-900'}`}>
                          {stats.total > 0 ? `${stats.percentage}%` : '—'}
                        </td>
                        <td className="py-3 px-4">
                          {stats.total === 0 ? (
                            <StatusText tone="neutral" label="No sessions" />
                          ) : isLow ? (
                            <StatusText tone="warning" label={`Below ${db.gradingConfig.attendanceThreshold}%`} />
                          ) : (
                            <StatusText tone="success" label="Eligible" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Session Attendance Log</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Recorded daily attendance entries for {selectedCourse?.courseCode} ({courseAttendanceRecords.length} total)
                </p>
              </div>
            </div>
            {courseAttendanceRecords.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No attendance sessions recorded for this course yet.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Student ID</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Remarks</th>
                      {isFaculty && <th className="py-3 px-4 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {courseAttendanceRecords.map((rec) => {
                      const stu = db.students.find((s) => s.id === rec.studentId);
                      const tone =
                        rec.status === 'Present' ? 'success' : rec.status === 'Leave' ? 'warning' : 'danger';
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {rec.date}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                            {stu?.studentCode ?? rec.studentId}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-900">
                            {stu?.fullName ?? 'Unknown'}
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusText tone={tone} label={rec.status} />
                          </td>
                          <td className="py-2.5 px-4 text-slate-500">{rec.remarks || '—'}</td>
                          {isFaculty && (
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDate(rec.date);
                                  setTab('mark');
                                }}
                                className="px-2.5 py-1 text-[11px] font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors whitespace-nowrap"
                              >
                                Edit Date
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
