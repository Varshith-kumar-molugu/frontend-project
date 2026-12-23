import React, { useMemo, useState } from 'react';
import { Download, FileBarChart2, FileText } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { calculateAttendanceStats, calculateMarkSummary } from '../../services/smsDatabase';
import { exportTableToPdf, exportToCsv } from '../../utils/exportUtils';

type ReportCategory = 'students' | 'attendance' | 'courses' | 'faculty' | 'performance';

export function ReportsModule() {
  const { db, currentUser } = useSms();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [category, setCategory] = useState<ReportCategory>('students');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [semFilter, setSemFilter] = useState('ALL');

  const tabs: { key: ReportCategory; label: string; adminOnly?: boolean }[] = [
    { key: 'students', label: 'Student Reports' },
    { key: 'attendance', label: 'Attendance Reports' },
    { key: 'courses', label: 'Course Reports' },
    { key: 'faculty', label: 'Faculty Reports', adminOnly: true },
    { key: 'performance', label: 'Academic Performance' },
  ];

  const visibleTabs = tabs.filter((t) => !t.adminOnly || isAdmin);

  const reportData = useMemo(() => {
    const facultyCourses =
      currentUser?.role === 'FACULTY'
        ? db.courses.filter((c) => c.facultyId === currentUser.linkedEntityId)
        : db.courses;
    const facultyCourseIds = facultyCourses.map((c) => c.id);

    const scopedStudents =
      isAdmin
        ? db.students
        : db.students.filter((s) =>
            db.enrollments.some((e) => e.studentId === s.id && facultyCourseIds.includes(e.courseId))
          );

    if (category === 'students') {
      const list = scopedStudents.filter(
        (s) =>
          (deptFilter === 'ALL' || s.departmentId === deptFilter) &&
          (semFilter === 'ALL' || s.semester === Number(semFilter))
      );
      return {
        title: 'Institutional Student Roster Report',
        headers: ['Student ID', 'Full Name', 'Department', 'Program', 'Semester', 'Email', 'Status'],
        rows: list.map((s) => {
          const dept = db.departments.find((d) => d.id === s.departmentId);
          return [s.studentCode, s.fullName, dept?.code ?? '—', s.program, `Sem ${s.semester}`, s.email, s.status];
        }),
      };
    }

    if (category === 'attendance') {
      const list = scopedStudents.filter(
        (s) =>
          (deptFilter === 'ALL' || s.departmentId === deptFilter) &&
          (semFilter === 'ALL' || s.semester === Number(semFilter))
      );
      return {
        title: 'Attendance Compliance Report',
        headers: ['Student ID', 'Full Name', 'Department', 'Present', 'Absent', 'Total Conducted', 'Attendance %', 'Standing'],
        rows: list.map((s) => {
          const dept = db.departments.find((d) => d.id === s.departmentId);
          const stats = calculateAttendanceStats(db.attendance, s.id);
          const standing =
            stats.total === 0
              ? 'No Data'
              : stats.percentage < db.gradingConfig.attendanceThreshold
                ? `Below ${db.gradingConfig.attendanceThreshold}%`
                : 'Compliant';
          return [
            s.studentCode,
            s.fullName,
            dept?.code ?? '—',
            stats.present,
            stats.absent,
            stats.total,
            stats.total > 0 ? `${stats.percentage}%` : '—',
            standing,
          ];
        }),
      };
    }

    if (category === 'courses') {
      const list = facultyCourses.filter(
        (c) =>
          (deptFilter === 'ALL' || c.departmentId === deptFilter) &&
          (semFilter === 'ALL' || c.semester === Number(semFilter))
      );
      return {
        title: 'Course Enrollment & Faculty Allocation Report',
        headers: ['Course Code', 'Course Title', 'Department', 'Semester', 'Credits', 'Assigned Faculty', 'Enrolled Students'],
        rows: list.map((c) => {
          const dept = db.departments.find((d) => d.id === c.departmentId);
          const fac = db.faculty.find((f) => f.id === c.facultyId);
          const count = db.enrollments.filter((e) => e.courseId === c.id && e.status === 'Enrolled').length;
          return [c.courseCode, c.courseName, dept?.code ?? '—', `Sem ${c.semester}`, c.credits, fac?.fullName ?? 'Unassigned', count];
        }),
      };
    }

    if (category === 'faculty') {
      const list = db.faculty.filter((f) => deptFilter === 'ALL' || f.departmentId === deptFilter);
      return {
        title: 'Faculty Workload & Department Report',
        headers: ['Faculty ID', 'Full Name', 'Department', 'Designation', 'Courses Assigned', 'Email'],
        rows: list.map((f) => {
          const dept = db.departments.find((d) => d.id === f.departmentId);
          const assigned = db.courses.filter((c) => c.facultyId === f.id);
          return [
            f.facultyCode,
            f.fullName,
            dept?.code ?? '—',
            f.designation,
            assigned.map((c) => c.courseCode).join(', ') || 'None',
            f.email,
          ];
        }),
      };
    }

    // Performance report
    const marksList = db.marks.filter((m) => {
      const crs = db.courses.find((c) => c.id === m.courseId);
      if (!isAdmin && !facultyCourseIds.includes(m.courseId)) return false;
      if (deptFilter !== 'ALL' && crs?.departmentId !== deptFilter) return false;
      if (semFilter !== 'ALL' && m.semester !== Number(semFilter)) return false;
      return true;
    });

    return {
      title: 'Academic Performance & Semester Results Report',
      headers: ['Student ID', 'Student Name', 'Course', 'Internal', 'Assignment', 'Exam', 'Total', 'Percentage', 'Grade'],
      rows: marksList.map((m) => {
        const stu = db.students.find((s) => s.id === m.studentId);
        const crs = db.courses.find((c) => c.id === m.courseId);
        const sum = calculateMarkSummary(m, db.gradingConfig);
        return [
          stu?.studentCode ?? '',
          stu?.fullName ?? '',
          crs?.courseCode ?? '',
          m.internalMarks,
          m.assignmentMarks,
          m.examMarks,
          sum.total,
          `${sum.percentage}%`,
          sum.grade,
        ];
      }),
    };
  }, [category, deptFilter, semFilter, db, isAdmin, currentUser]);

  const handleExportCsv = () => {
    exportToCsv(`northbridge-${category}-report`, reportData.headers, reportData.rows);
  };

  const handleExportPdf = () => {
    exportTableToPdf({
      filename: `northbridge-${category}-report`,
      title: reportData.title,
      subtitle: `Generated on ${new Date().toLocaleDateString()} · Records: ${reportData.rows.length}`,
      headers: reportData.headers,
      rows: reportData.rows,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Institutional Reports
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Generate filtered student, attendance, course, faculty, and academic performance reports in CSV or PDF.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={reportData.rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={reportData.rows.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg disabled:opacity-40 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit">
        {visibleTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setCategory(t.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              category === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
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

        {category !== 'faculty' && (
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
        )}

        <div className="ml-auto text-xs text-slate-500 tabular-nums">
          {reportData.rows.length} rows in preview
        </div>
      </div>

      {/* Preview Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <FileBarChart2 className="w-4 h-4 text-indigo-700" />
          <h2 className="text-sm font-semibold text-slate-900">{reportData.title}</h2>
        </div>

        {reportData.rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No records match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  {reportData.headers.map((h) => (
                    <th key={h} className="py-3 px-4 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-3 px-4 tabular-nums text-slate-700 whitespace-nowrap">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
