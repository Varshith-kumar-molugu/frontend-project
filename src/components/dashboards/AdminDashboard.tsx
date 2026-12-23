import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BookOpen, Building2, GraduationCap, Users } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { calculateMarkSummary } from '../../services/smsDatabase';

export function AdminDashboard() {
  const { db, setActiveModule } = useSms();

  const activeStudents = db.students.filter((s) => s.status === 'Active').length;

  const enrollmentByDept = useMemo(() => {
    return db.departments.map((dept) => {
      const studentCount = db.students.filter((s) => s.departmentId === dept.id).length;
      const courseCount = db.courses.filter((c) => c.departmentId === dept.id).length;
      return {
        name: dept.code,
        fullName: dept.name,
        students: studentCount,
        courses: courseCount,
      };
    });
  }, [db.departments, db.students, db.courses]);

  const attendanceByDate = useMemo(() => {
    const dateMap = new Map<string, { present: number; total: number }>();
    db.attendance.forEach((rec) => {
      const cur = dateMap.get(rec.date) ?? { present: 0, total: 0 };
      cur.total += 1;
      if (rec.status === 'Present') cur.present += 1;
      dateMap.set(rec.date, cur);
    });
    return Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([date, stats]) => ({
        date: date.slice(5),
        rate: stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0,
      }));
  }, [db.attendance]);

  const gradeDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    db.gradingConfig.scale.forEach((rule) => counts.set(rule.grade, 0));
    db.marks.forEach((m) => {
      const summary = calculateMarkSummary(m, db.gradingConfig);
      counts.set(summary.grade, (counts.get(summary.grade) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([grade, count]) => ({ grade, count }))
      .filter((item) => item.count > 0 || ['A+', 'A', 'B+', 'B', 'C+'].includes(item.grade));
  }, [db.marks, db.gradingConfig]);

  const overallAttendanceRate = useMemo(() => {
    if (db.attendance.length === 0) return 100;
    const present = db.attendance.filter((a) => a.status === 'Present').length;
    return Math.round((present / db.attendance.length) * 1000) / 10;
  }, [db.attendance]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Institution Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Academic Year 2026–2027 · Central administrative telemetry across all departments
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('reports')}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Generate Reports
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('students')}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Manage Students
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Students</span>
            <GraduationCap className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {db.students.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {activeStudents} active · {db.students.length - activeStudents} inactive or graduated
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Faculty Members</span>
            <Users className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {db.faculty.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            Across {db.departments.length} academic departments
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Courses</span>
            <BookOpen className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {db.courses.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {db.enrollments.length} total course enrollments
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Institution Attendance</span>
            <Building2 className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 text-3xl font-display font-semibold text-slate-900 tabular-nums">
            {overallAttendanceRate}%
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            Minimum policy threshold: {db.gradingConfig.attendanceThreshold}%
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Department Enrollment & Courses</h2>
              <p className="text-xs text-slate-500 mt-0.5">Student headcount and active courses per department</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={enrollmentByDept} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="students" name="Students" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="courses" name="Courses" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Daily Attendance Rate Trend</h2>
              <p className="text-xs text-slate-500 mt-0.5">Percentage of present records across recent class dates</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceByDate} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3730a3" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#3730a3" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Attendance Rate']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="#3730a3"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#attGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Academic Grade Distribution & Recent System Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Academic Grade Distribution</h2>
              <p className="text-xs text-slate-500 mt-0.5">Recorded evaluations under active grading scale</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('academics')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
            >
              Academics
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gradeDistribution} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="grade" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Grades Recorded" fill="#1e40af" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recent System Activity</h2>
              <p className="text-xs text-slate-500 mt-0.5">Latest recorded administrative and faculty actions</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('settings')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
            >
              View Audit Logs
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {db.auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">
                    {log.action} · <span className="font-normal text-slate-500">{log.module}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 truncate">{log.details}</p>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {log.userName} · {log.role}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                  {new Date(log.timestamp).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
