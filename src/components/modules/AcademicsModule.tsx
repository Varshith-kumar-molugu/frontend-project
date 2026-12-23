import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Download, FileText } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { calculateMarkSummary } from '../../services/smsDatabase';
import { exportTableToPdf } from '../../utils/exportUtils';
import { EmptyState, StatusText } from '../ui/CommonUI';

interface DraftMark {
  internalMarks: number;
  assignmentMarks: number;
  examMarks: number;
}

export function AcademicsModule() {
  const { db, currentUser, saveMarkEntry, saveMarkBatch, setActiveModule, focusedCourseId, setFocusedCourseId } = useSms();
  const isStudent = currentUser?.role === 'STUDENT';
  const isAdmin = currentUser?.role === 'ADMIN';
  const cfg = db.gradingConfig;
  const maxTotal = cfg.maxInternal + cfg.maxAssignment + cfg.maxExam;

  const permittedCourses = useMemo(() => {
    if (isAdmin) return db.courses;
    if (currentUser?.role === 'FACULTY') {
      return db.courses.filter((c) => c.facultyId === currentUser.linkedEntityId);
    }
    return [];
  }, [db.courses, isAdmin, currentUser]);

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    focusedCourseId && permittedCourses.some((c) => c.id === focusedCourseId)
      ? focusedCourseId
      : permittedCourses[0]?.id ?? ''
  );
  const [drafts, setDrafts] = useState<Record<string, DraftMark>>({});

  useEffect(() => {
    if (focusedCourseId && permittedCourses.some((c) => c.id === focusedCourseId)) {
      setSelectedCourseId(focusedCourseId);
      setFocusedCourseId(null);
      return;
    }
    if (!permittedCourses.some((c) => c.id === selectedCourseId)) {
      setSelectedCourseId(permittedCourses[0]?.id ?? '');
    }
  }, [permittedCourses, selectedCourseId, focusedCourseId, setFocusedCourseId]);

  const selectedCourse = db.courses.find((c) => c.id === selectedCourseId);

  const enrolledStudents = useMemo(() => {
    if (!selectedCourseId) return [];
    const stuIds = db.enrollments
      .filter((e) => e.courseId === selectedCourseId && e.status === 'Enrolled')
      .map((e) => e.studentId);
    return db.students.filter((s) => stuIds.includes(s.id));
  }, [db.enrollments, db.students, selectedCourseId]);

  useEffect(() => {
    const next: Record<string, DraftMark> = {};
    enrolledStudents.forEach((stu) => {
      const existing = db.marks.find(
        (m) => m.studentId === stu.id && m.courseId === selectedCourseId
      );
      next[stu.id] = {
        internalMarks: existing?.internalMarks ?? 0,
        assignmentMarks: existing?.assignmentMarks ?? 0,
        examMarks: existing?.examMarks ?? 0,
      };
    });
    setDrafts(next);
  }, [enrolledStudents, db.marks, selectedCourseId]);

  // Student Report Card & Marks View
  if (isStudent && currentUser?.linkedEntityId) {
    const student = db.students.find((s) => s.id === currentUser.linkedEntityId);
    const dept = db.departments.find((d) => d.id === student?.departmentId);
    const stuEnrollments = db.enrollments.filter(
      (e) => e.studentId === currentUser.linkedEntityId && e.status === 'Enrolled'
    );

    const rows = stuEnrollments.map((enr) => {
      const crs = db.courses.find((c) => c.id === enr.courseId);
      const mrk = db.marks.find(
        (m) => m.studentId === currentUser.linkedEntityId && m.courseId === enr.courseId
      );
      const summary = mrk ? calculateMarkSummary(mrk, cfg) : null;
      return { enrollment: enr, course: crs, mark: mrk, summary };
    });

    const graded = rows.filter((r) => r.summary !== null);
    const avgGpa =
      graded.length > 0
        ? (graded.reduce((sum, r) => sum + (r.summary?.gradePoints ?? 0), 0) / graded.length).toFixed(2)
        : '—';
    const avgPct =
      graded.length > 0
        ? `${(graded.reduce((sum, r) => sum + (r.summary?.percentage ?? 0), 0) / graded.length).toFixed(1)}%`
        : '—';

    const handleDownloadReportCard = () => {
      if (!student) return;
      exportTableToPdf({
        filename: `report-card-${student.studentCode}`,
        title: 'Official Semester Academic Report Card',
        subtitle: `Academic Year ${student.academicYear} · Semester ${student.semester}`,
        metadata: [
          { label: 'Student Name', value: student.fullName },
          { label: 'Student ID', value: student.studentCode },
          { label: 'Department', value: dept?.name ?? '—' },
          { label: 'Program', value: student.program },
          { label: 'Average Score', value: avgPct },
          { label: 'Semester GPA', value: `${avgGpa} / 4.00` },
        ],
        headers: [
          'Course Code',
          'Course Title',
          'Credits',
          `Internal (/${cfg.maxInternal})`,
          `Assignment (/${cfg.maxAssignment})`,
          `Exam (/${cfg.maxExam})`,
          `Total (/${maxTotal})`,
          'Percentage',
          'Grade',
        ],
        rows: rows.map((r) => [
          r.course?.courseCode ?? '',
          r.course?.courseName ?? '',
          r.course?.credits ?? 0,
          r.mark ? r.mark.internalMarks : 'Pending',
          r.mark ? r.mark.assignmentMarks : 'Pending',
          r.mark ? r.mark.examMarks : 'Pending',
          r.summary ? r.summary.total : '—',
          r.summary ? `${r.summary.percentage}%` : '—',
          r.summary ? r.summary.grade : 'Pending',
        ]),
        footerNote: `Generated by Student Management on ${new Date().toLocaleDateString()}. Grading scale configured by Academic Administration.`,
      });
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
              Academic Marks & Report Card
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Internal, assignment, and final examination results under active institutional grading rules.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadReportCard}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Report Card (PDF)
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <span className="text-xs font-medium text-slate-500">Evaluated Courses</span>
            <div className="mt-1.5 text-2xl font-display font-semibold text-slate-900 tabular-nums">
              {graded.length} / {rows.length}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <span className="text-xs font-medium text-slate-500">Semester Average</span>
            <div className="mt-1.5 text-2xl font-display font-semibold text-slate-900 tabular-nums">
              {avgPct}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <span className="text-xs font-medium text-slate-500">Calculated GPA</span>
            <div className="mt-1.5 text-2xl font-display font-semibold text-indigo-800 tabular-nums">
              {avgGpa}
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={<Award className="w-5 h-5" />}
            title="No enrolled courses to evaluate"
            description="Enroll in courses first to view your internal marks, examination scores, and semester report card."
            actionLabel="Browse & Add Courses"
            onAction={() => setActiveModule('courses')}
          />
        ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-4 text-right">Credits</th>
                  <th className="py-3 px-4 text-right">Internal /{cfg.maxInternal}</th>
                  <th className="py-3 px-4 text-right">Assignment /{cfg.maxAssignment}</th>
                  <th className="py-3 px-4 text-right">Exam /{cfg.maxExam}</th>
                  <th className="py-3 px-4 text-right">Total /{maxTotal}</th>
                  <th className="py-3 px-4 text-right">%</th>
                  <th className="py-3 px-4 text-right">Grade</th>
                  <th className="py-3 px-4">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {rows.map((r) => (
                  <tr key={r.enrollment.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="font-mono font-semibold text-indigo-900">{r.course?.courseCode}</div>
                      <div className="text-slate-700">{r.course?.courseName}</div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-600">{r.course?.credits}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                      {r.mark ? r.mark.internalMarks : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                      {r.mark ? r.mark.assignmentMarks : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                      {r.mark ? r.mark.examMarks : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                      {r.summary ? r.summary.total : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-800">
                      {r.summary ? `${r.summary.percentage}%` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-indigo-800">
                      {r.summary ? r.summary.grade : 'Pending'}
                    </td>
                    <td className="py-3 px-4">
                      {!r.summary ? (
                        <StatusText tone="neutral" label="Awaiting Marks" />
                      ) : r.summary.passed ? (
                        <StatusText tone="success" label={r.summary.label} />
                      ) : (
                        <StatusText tone="danger" label="Fail" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}
      </div>
    );
  }

  // Faculty / Admin Gradebook View
  const handleFieldChange = (studentId: string, field: keyof DraftMark, rawValue: string) => {
    const val = Math.max(0, Number(rawValue) || 0);
    const maxCap =
      field === 'internalMarks'
        ? cfg.maxInternal
        : field === 'assignmentMarks'
          ? cfg.maxAssignment
          : cfg.maxExam;
    const clamped = Math.min(maxCap, val);
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] ?? { internalMarks: 0, assignmentMarks: 0, examMarks: 0 }),
        [field]: clamped,
      },
    }));
  };

  const handleSaveRow = (studentId: string) => {
    if (!selectedCourse) return;
    const d = drafts[studentId];
    if (!d) return;
    saveMarkEntry({
      studentId,
      courseId: selectedCourse.id,
      semester: selectedCourse.semester,
      internalMarks: d.internalMarks,
      assignmentMarks: d.assignmentMarks,
      examMarks: d.examMarks,
    });
  };

  const handleSaveAll = () => {
    if (!selectedCourse) return;
    const entries = enrolledStudents
      .map((stu) => {
        const d = drafts[stu.id];
        if (!d) return null;
        return {
          studentId: stu.id,
          internalMarks: d.internalMarks,
          assignmentMarks: d.assignmentMarks,
          examMarks: d.examMarks,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    saveMarkBatch(selectedCourse.id, selectedCourse.semester, entries);
  };

  const exportCourseGradebookPdf = () => {
    if (!selectedCourse) return;
    exportTableToPdf({
      filename: `gradebook-${selectedCourse.courseCode}`,
      title: `Course Academic Assessment — ${selectedCourse.courseCode}`,
      subtitle: selectedCourse.courseName,
      headers: [
        'Student ID',
        'Student Name',
        `Internal (/${cfg.maxInternal})`,
        `Assignment (/${cfg.maxAssignment})`,
        `Exam (/${cfg.maxExam})`,
        `Total (/${maxTotal})`,
        'Percentage',
        'Grade',
      ],
      rows: enrolledStudents.map((stu) => {
        const d = drafts[stu.id] ?? { internalMarks: 0, assignmentMarks: 0, examMarks: 0 };
        const sum = calculateMarkSummary(d, cfg);
        return [
          stu.studentCode,
          stu.fullName,
          d.internalMarks,
          d.assignmentMarks,
          d.examMarks,
          sum.total,
          `${sum.percentage}%`,
          sum.grade,
        ];
      }),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Academic Marks & Grading
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Enter internal, assignment, and examination marks. Percentages and letter grades compute using configurable rules.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!selectedCourse || enrolledStudents.length === 0}
            onClick={exportCourseGradebookPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg disabled:opacity-40 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            disabled={!selectedCourse || enrolledStudents.length === 0}
            onClick={handleSaveAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg disabled:opacity-40 whitespace-nowrap"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Save All Marks
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 max-w-md">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Course Gradebook</label>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 font-medium"
          >
            {permittedCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.courseCode} · {c.courseName} (Sem {c.semester})
              </option>
            ))}
          </select>
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          Max Marks: Internal {cfg.maxInternal} · Assignment {cfg.maxAssignment} · Exam {cfg.maxExam} (Total {maxTotal})
        </div>
      </div>

      {!selectedCourse || enrolledStudents.length === 0 ? (
        <EmptyState
          icon={<Award className="w-5 h-5" />}
          title="No enrolled students to grade"
          description="Select a course with active student enrollments to enter marks."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Student ID</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4 text-right">Internal /{cfg.maxInternal}</th>
                  <th className="py-3 px-4 text-right">Assignment /{cfg.maxAssignment}</th>
                  <th className="py-3 px-4 text-right">Exam /{cfg.maxExam}</th>
                  <th className="py-3 px-4 text-right">Total /{maxTotal}</th>
                  <th className="py-3 px-4 text-right">%</th>
                  <th className="py-3 px-4 text-right">Grade</th>
                  <th className="py-3 px-4 text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {enrolledStudents.map((stu) => {
                  const d = drafts[stu.id] ?? { internalMarks: 0, assignmentMarks: 0, examMarks: 0 };
                  const sum = calculateMarkSummary(d, cfg);
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                        {stu.studentCode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{stu.fullName}</td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          max={cfg.maxInternal}
                          value={d.internalMarks}
                          onChange={(e) => handleFieldChange(stu.id, 'internalMarks', e.target.value)}
                          className="w-16 px-2 py-1 text-right text-xs border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          max={cfg.maxAssignment}
                          value={d.assignmentMarks}
                          onChange={(e) => handleFieldChange(stu.id, 'assignmentMarks', e.target.value)}
                          className="w-16 px-2 py-1 text-right text-xs border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          max={cfg.maxExam}
                          value={d.examMarks}
                          onChange={(e) => handleFieldChange(stu.id, 'examMarks', e.target.value)}
                          className="w-16 px-2 py-1 text-right text-xs border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
                        />
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums text-slate-900">
                        {sum.total}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                        {sum.percentage}%
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-indigo-800">
                        {sum.grade}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSaveRow(stu.id)}
                          className="px-2.5 py-1 text-xs font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors"
                        >
                          Save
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
    </div>
  );
}
