import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  Announcement,
  AttendanceRecord,
  AuditLog,
  Course,
  DayOfWeek,
  Department,
  Enrollment,
  Faculty,
  GradingConfig,
  MarkRecord,
  ModuleKey,
  SmsDatabaseState,
  Student,
  TimetableSlot,
  UserAccount,
  UserRole,
} from '../types/sms';
import {
  buildUsernameFromEmail,
  generateId,
  loadDatabase,
  resetDatabaseStorage,
  saveDatabase,
  SESSION_STORAGE_KEY,
} from '../services/smsDatabase';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export const ROLE_PERMISSIONS: Record<UserRole, ModuleKey[]> = {
  ADMIN: [
    'dashboard',
    'students',
    'faculty',
    'departments',
    'courses',
    'enrollment',
    'attendance',
    'academics',
    'timetable',
    'reports',
    'announcements',
    'settings',
    'profile',
  ],
  FACULTY: [
    'dashboard',
    'courses',
    'students',
    'attendance',
    'academics',
    'timetable',
    'reports',
    'announcements',
    'profile',
  ],
  STUDENT: [
    'dashboard',
    'courses',
    'attendance',
    'academics',
    'timetable',
    'announcements',
    'profile',
  ],
};

interface SmsContextValue {
  db: SmsDatabaseState;
  currentUser: UserAccount | null;
  activeModule: ModuleKey;
  setActiveModule: (mod: ModuleKey, courseId?: string) => void;
  focusedCourseId: string | null;
  setFocusedCourseId: (courseId: string | null) => void;
  toasts: ToastMessage[];
  notify: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  login: (identifier: string, password: string) => { ok: boolean; error?: string };
  loginAsDemoRole: (role: UserRole) => void;
  registerStudentAccount: (payload: {
    studentCode: string;
    fullName: string;
    email: string;
    username: string;
    password: string;
    departmentId: string;
    program: string;
    semester: number;
    phone: string;
    guardianName: string;
    guardianPhone: string;
  }) => { ok: boolean; error?: string };
  registerFacultyAccount: (payload: {
    facultyCode: string;
    fullName: string;
    email: string;
    username: string;
    password: string;
    departmentId: string;
    designation: string;
    phone: string;
    officeRoom: string;
  }) => { ok: boolean; error?: string };
  logout: () => void;
  resetPasswordByIdentifier: (identifier: string, newPassword: string) => { ok: boolean; error?: string };
  updateUserProfile: (updates: Partial<Pick<UserAccount, 'fullName' | 'email' | 'password' | 'avatarUrl'>>) => void;

  // Admin & Academic CRUD
  upsertStudent: (
    student: Omit<Student, 'id'> & { id?: string },
    loginConfig?: { username: string; password: string; isActive: boolean },
    autoEnroll?: boolean
  ) => void;
  deleteStudent: (studentId: string) => void;
  toggleStudentStatus: (studentId: string, status: Student['status']) => void;

  upsertFaculty: (
    fac: Omit<Faculty, 'id'> & { id?: string },
    loginConfig?: { username: string; password: string; isActive: boolean },
    assignedCourseIds?: string[]
  ) => void;
  deleteFaculty: (facultyId: string) => void;

  upsertDepartment: (dept: Omit<Department, 'id'> & { id?: string }) => void;
  deleteDepartment: (deptId: string) => void;

  upsertCourse: (course: Omit<Course, 'id'> & { id?: string }) => void;
  deleteCourse: (courseId: string) => void;

  addEnrollment: (studentId: string, courseId: string, semester: number, academicYear: string) => boolean;
  removeEnrollment: (enrollmentId: string) => void;
  enrollSelfInCourse: (courseId: string) => boolean;
  dropSelfCourse: (courseId: string) => void;

  saveAttendanceBatch: (
    courseId: string,
    date: string,
    entries: { studentId: string; status: AttendanceRecord['status']; remarks?: string }[]
  ) => void;

  saveMarkEntry: (entry: {
    studentId: string;
    courseId: string;
    semester: number;
    internalMarks: number;
    assignmentMarks: number;
    examMarks: number;
  }) => void;
  saveMarkBatch: (
    courseId: string,
    semester: number,
    entries: {
      studentId: string;
      internalMarks: number;
      assignmentMarks: number;
      examMarks: number;
    }[]
  ) => void;

  upsertTimetableSlot: (slot: Omit<TimetableSlot, 'id'> & { id?: string }) => void;
  deleteTimetableSlot: (slotId: string) => void;

  publishAnnouncement: (ann: Omit<Announcement, 'id' | 'authorId' | 'authorName' | 'authorRole' | 'createdAt'>) => void;
  deleteAnnouncement: (annId: string) => void;

  updateGradingConfig: (config: GradingConfig) => void;
  toggleUserActive: (userId: string) => void;
  createOrUpdateUser: (user: Omit<UserAccount, 'id'> & { id?: string }) => void;
  resetAllPrototypeData: () => void;
}

const SmsContext = createContext<SmsContextValue | null>(null);

export function SmsProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<SmsDatabaseState>(() => loadDatabase());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SESSION_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [activeModule, setActiveModuleState] = useState<ModuleKey>('dashboard');
  const [focusedCourseId, setFocusedCourseId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentUser = db.users.find((u) => u.id === currentUserId && u.isActive) ?? null;

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const appendAudit = useCallback(
    (prev: SmsDatabaseState, user: UserAccount | null, action: string, module: string, details: string): AuditLog[] => {
      if (!user) return prev.auditLogs;
      const entry: AuditLog = {
        id: generateId('log'),
        timestamp: new Date().toISOString(),
        userId: user.id,
        userName: user.fullName,
        role: user.role,
        action,
        module,
        details,
      };
      return [entry, ...prev.auditLogs].slice(0, 120);
    },
    []
  );

  const setActiveModule = useCallback(
    (mod: ModuleKey, courseId?: string) => {
      if (!currentUser) return;
      const allowed = ROLE_PERMISSIONS[currentUser.role];
      if (!allowed.includes(mod)) {
        notify('error', 'Access Restricted', `Your ${currentUser.role.toLowerCase()} account does not have permission for this module.`);
        setActiveModuleState('dashboard');
        setFocusedCourseId(null);
        return;
      }
      setFocusedCourseId(courseId ?? null);
      setActiveModuleState(mod);
    },
    [currentUser, notify]
  );

  const login = useCallback(
    (identifier: string, password: string) => {
      const clean = identifier.trim().toLowerCase();
      const user = db.users.find(
        (u) => u.email.toLowerCase() === clean || u.username.toLowerCase() === clean
      );
      if (!user) {
        return { ok: false, error: 'No account matches that email or username.' };
      }
      if (!user.isActive) {
        return { ok: false, error: 'This account is currently deactivated. Contact an administrator.' };
      }
      if (user.password !== password) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }

      try {
        localStorage.setItem(SESSION_STORAGE_KEY, user.id);
      } catch {
        // ignore
      }
      setCurrentUserId(user.id);
      setActiveModuleState('dashboard');
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === user.id ? { ...u, lastLoginAt: new Date().toISOString() } : u
        ),
        auditLogs: appendAudit(prev, user, 'User Sign-In', 'Authentication', `Signed in as ${user.role}.`),
      }));
      notify('success', `Welcome back, ${user.fullName}`);
      return { ok: true };
    },
    [db.users, appendAudit, notify]
  );

  const loginAsDemoRole = useCallback(
    (role: UserRole) => {
      if (role === 'ADMIN') {
        notify('info', 'Password Required', 'Administrator sign-in always requires your password.');
        return;
      }
      const target = db.users.find((u) => u.role === role && u.isActive);
      if (!target) {
        notify('error', 'Demo account unavailable');
        return;
      }
      login(target.email, target.password);
    },
    [db.users, login, notify]
  );

  const registerStudentAccount = useCallback(
    (payload: {
      studentCode: string;
      fullName: string;
      email: string;
      username: string;
      password: string;
      departmentId: string;
      program: string;
      semester: number;
      phone: string;
      guardianName: string;
      guardianPhone: string;
    }) => {
      const cleanEmail = payload.email.trim().toLowerCase();
      const cleanUsername = payload.username.trim().toLowerCase();
      const cleanCode = payload.studentCode.trim().toUpperCase();

      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail || u.username.toLowerCase() === cleanUsername)) {
        return { ok: false, error: 'An account with this email or username already exists.' };
      }
      if (db.students.some((s) => s.studentCode.toLowerCase() === cleanCode.toLowerCase())) {
        return { ok: false, error: 'A student with this Student ID already exists.' };
      }
      if (payload.password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }

      const studentId = generateId('stu');
      const userId = generateId('usr');
      const today = new Date().toISOString().slice(0, 10);

      const newStudent: Student = {
        id: studentId,
        studentCode: cleanCode,
        fullName: payload.fullName.trim(),
        dateOfBirth: '2005-01-15',
        gender: 'Prefer not to say',
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        address: '',
        departmentId: payload.departmentId,
        program: payload.program.trim() || 'Undergraduate Program',
        semester: payload.semester,
        academicYear: '2026-2027',
        admissionDate: today,
        guardianName: payload.guardianName.trim() || 'Parent / Guardian',
        guardianPhone: payload.guardianPhone.trim() || payload.phone.trim(),
        status: 'Active',
      };

      const newUser: UserAccount = {
        id: userId,
        username: payload.username.trim(),
        email: payload.email.trim(),
        password: payload.password,
        role: 'STUDENT',
        fullName: payload.fullName.trim(),
        linkedEntityId: studentId,
        isActive: true,
        lastLoginAt: new Date().toISOString(),
      };

      const matchingCourses = db.courses.filter(
        (c) =>
          (c.departmentId === payload.departmentId && c.semester === payload.semester) ||
          (payload.semester === 1 && c.courseCode === 'MA101')
      );
      const autoEnrollments: Enrollment[] = matchingCourses.map((c) => ({
        id: generateId('enr'),
        studentId,
        courseId: c.id,
        semester: payload.semester,
        academicYear: '2026-2027',
        enrolledDate: today,
        status: 'Enrolled',
      }));

      try {
        localStorage.setItem(SESSION_STORAGE_KEY, userId);
      } catch {
        // ignore
      }
      setCurrentUserId(userId);
      setActiveModuleState('dashboard');
      setDb((prev) => ({
        ...prev,
        students: [newStudent, ...prev.students],
        users: [newUser, ...prev.users],
        enrollments: [...autoEnrollments, ...prev.enrollments],
        auditLogs: appendAudit(
          prev,
          newUser,
          'Student Self-Registered',
          'Students',
          `${newStudent.studentCode} · ${newStudent.fullName} (saved in Student Directory)`
        ),
      }));
      notify('success', 'Student account created', `Saved to Student Directory as ${newStudent.studentCode}.`);
      return { ok: true };
    },
    [db.users, db.students, db.courses, appendAudit, notify]
  );

  const registerFacultyAccount = useCallback(
    (payload: {
      facultyCode: string;
      fullName: string;
      email: string;
      username: string;
      password: string;
      departmentId: string;
      designation: string;
      phone: string;
      officeRoom: string;
    }) => {
      const cleanEmail = payload.email.trim().toLowerCase();
      const cleanUsername = payload.username.trim().toLowerCase();
      const cleanCode = payload.facultyCode.trim().toUpperCase();

      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail || u.username.toLowerCase() === cleanUsername)) {
        return { ok: false, error: 'An account with this email or username already exists.' };
      }
      if (db.faculty.some((f) => f.facultyCode.toLowerCase() === cleanCode.toLowerCase())) {
        return { ok: false, error: 'A faculty member with this Faculty ID already exists.' };
      }
      if (payload.password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }

      const facultyId = generateId('fac');
      const userId = generateId('usr');

      const newFaculty: Faculty = {
        id: facultyId,
        facultyCode: cleanCode,
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        departmentId: payload.departmentId,
        designation: payload.designation.trim() || 'Assistant Professor',
        qualification: '',
        officeRoom: payload.officeRoom.trim(),
      };

      const newUser: UserAccount = {
        id: userId,
        username: payload.username.trim(),
        email: payload.email.trim(),
        password: payload.password,
        role: 'FACULTY',
        fullName: payload.fullName.trim(),
        linkedEntityId: facultyId,
        isActive: true,
        lastLoginAt: new Date().toISOString(),
      };

      try {
        localStorage.setItem(SESSION_STORAGE_KEY, userId);
      } catch {
        // ignore
      }
      setCurrentUserId(userId);
      setActiveModuleState('dashboard');
      setDb((prev) => ({
        ...prev,
        faculty: [newFaculty, ...prev.faculty],
        users: [newUser, ...prev.users],
        auditLogs: appendAudit(
          prev,
          newUser,
          'Faculty Self-Registered',
          'Faculty',
          `${newFaculty.facultyCode} · ${newFaculty.fullName} (saved in Faculty Directory)`
        ),
      }));
      notify('success', 'Faculty account created', `Saved to Faculty Directory as ${newFaculty.facultyCode}.`);
      return { ok: true };
    },
    [db.users, db.faculty, appendAudit, notify]
  );

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    setCurrentUserId(null);
    setActiveModuleState('dashboard');
    notify('info', 'Signed out cleanly');
  }, [notify]);

  const resetPasswordByIdentifier = useCallback(
    (identifier: string, newPassword: string) => {
      const clean = identifier.trim().toLowerCase();
      const target = db.users.find(
        (u) => u.email.toLowerCase() === clean || u.username.toLowerCase() === clean
      );
      if (!target) {
        return { ok: false, error: 'No account found with that email or username.' };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === target.id ? { ...u, password: newPassword } : u)),
        auditLogs: appendAudit(prev, target, 'Password Reset', 'Authentication', `Updated password for ${target.email}.`),
      }));
      notify('success', 'Password Updated', 'You can now sign in with your new password.');
      return { ok: true };
    },
    [db.users, appendAudit, notify]
  );

  const updateUserProfile = useCallback(
    (updates: Partial<Pick<UserAccount, 'fullName' | 'email' | 'password' | 'avatarUrl'>>) => {
      if (!currentUser) return;
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, ...updates } : u)),
        faculty:
          currentUser.role === 'FACULTY' && currentUser.linkedEntityId
            ? prev.faculty.map((f) =>
                f.id === currentUser.linkedEntityId
                  ? {
                      ...f,
                      ...(updates.fullName !== undefined ? { fullName: updates.fullName } : {}),
                      ...(updates.email !== undefined ? { email: updates.email } : {}),
                      ...(updates.avatarUrl !== undefined ? { profilePhoto: updates.avatarUrl } : {}),
                    }
                  : f
              )
            : prev.faculty,
        students:
          currentUser.role === 'STUDENT' && currentUser.linkedEntityId
            ? prev.students.map((s) =>
                s.id === currentUser.linkedEntityId
                  ? {
                      ...s,
                      ...(updates.fullName !== undefined ? { fullName: updates.fullName } : {}),
                      ...(updates.email !== undefined ? { email: updates.email } : {}),
                      ...(updates.avatarUrl !== undefined ? { profilePhoto: updates.avatarUrl } : {}),
                    }
                  : s
              )
            : prev.students,
        auditLogs: appendAudit(prev, currentUser, 'Updated Profile', 'Profile', 'Updated account details.'),
      }));
      notify('success', 'Profile Saved');
    },
    [currentUser, appendAudit, notify]
  );

  const upsertStudent = useCallback(
    (
      student: Omit<Student, 'id'> & { id?: string },
      loginConfig?: { username: string; password: string; isActive: boolean },
      autoEnroll = true
    ) => {
      const isEdit = Boolean(student.id);
      const id = student.id ?? generateId('stu');
      const nextStudent: Student = { ...student, id };

      setDb((prev) => {
        const existingUser = prev.users.find((u) => u.linkedEntityId === id && u.role === 'STUDENT');
        const nextUsername =
          loginConfig?.username.trim() ||
          existingUser?.username ||
          buildUsernameFromEmail(nextStudent.email, nextStudent.studentCode);
        const nextPassword = loginConfig?.password || existingUser?.password || 'Password123!';
        const nextActive = loginConfig?.isActive ?? existingUser?.isActive ?? (nextStudent.status === 'Active');

        const syncedUser: UserAccount = {
          id: existingUser?.id ?? generateId('usr'),
          username: nextUsername,
          email: nextStudent.email,
          password: nextPassword,
          role: 'STUDENT',
          fullName: nextStudent.fullName,
          avatarUrl: nextStudent.profilePhoto,
          linkedEntityId: id,
          isActive: nextActive,
          lastLoginAt: existingUser?.lastLoginAt,
        };

        const nextUsers = existingUser
          ? prev.users.map((u) => (u.id === existingUser.id ? syncedUser : u))
          : [syncedUser, ...prev.users];

        let nextEnrollments = prev.enrollments;
        if (!isEdit && autoEnroll) {
          const today = new Date().toISOString().slice(0, 10);
          const matchingCourses = prev.courses.filter(
            (c) =>
              (c.departmentId === nextStudent.departmentId && c.semester === nextStudent.semester) ||
              (nextStudent.semester === 1 && c.courseCode === 'MA101')
          );
          const newEnrollments: Enrollment[] = matchingCourses.map((c) => ({
            id: generateId('enr'),
            studentId: id,
            courseId: c.id,
            semester: nextStudent.semester,
            academicYear: nextStudent.academicYear,
            enrolledDate: today,
            status: 'Enrolled',
          }));
          nextEnrollments = [...newEnrollments, ...prev.enrollments];
        }

        return {
          ...prev,
          students: isEdit
            ? prev.students.map((s) => (s.id === id ? nextStudent : s))
            : [nextStudent, ...prev.students],
          users: nextUsers,
          enrollments: nextEnrollments,
          auditLogs: appendAudit(
            prev,
            currentUser,
            isEdit ? 'Updated Student Record & Login' : 'Created Student Record & Login',
            'Students',
            `${nextStudent.studentCode} · ${nextStudent.fullName} (@${nextUsername})`
          ),
        };
      });
      notify(
        'success',
        isEdit ? 'Student & login updated' : 'Student & login created',
        `${nextStudent.fullName} (${nextStudent.studentCode})`
      );
    },
    [currentUser, appendAudit, notify]
  );

  const deleteStudent = useCallback(
    (studentId: string) => {
      const target = db.students.find((s) => s.id === studentId);
      setDb((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== studentId),
        users: prev.users.filter((u) => !(u.linkedEntityId === studentId && u.role === 'STUDENT')),
        enrollments: prev.enrollments.filter((e) => e.studentId !== studentId),
        attendance: prev.attendance.filter((a) => a.studentId !== studentId),
        marks: prev.marks.filter((m) => m.studentId !== studentId),
        auditLogs: appendAudit(
          prev,
          currentUser,
          'Deleted Student Record',
          'Students',
          target ? `${target.studentCode} · ${target.fullName}` : studentId
        ),
      }));
      notify('info', 'Student record and login removed');
    },
    [db.students, currentUser, appendAudit, notify]
  );

  const toggleStudentStatus = useCallback(
    (studentId: string, status: Student['status']) => {
      setDb((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === studentId ? { ...s, status } : s)),
        users: prev.users.map((u) =>
          u.linkedEntityId === studentId && u.role === 'STUDENT'
            ? { ...u, isActive: status === 'Active' }
            : u
        ),
        auditLogs: appendAudit(prev, currentUser, 'Changed Student Status', 'Students', `Set status to ${status}`),
      }));
      notify('success', `Student status set to ${status}`);
    },
    [currentUser, appendAudit, notify]
  );

  const upsertFaculty = useCallback(
    (
      fac: Omit<Faculty, 'id'> & { id?: string },
      loginConfig?: { username: string; password: string; isActive: boolean },
      assignedCourseIds?: string[]
    ) => {
      const isEdit = Boolean(fac.id);
      const id = fac.id ?? generateId('fac');
      const nextFac: Faculty = { ...fac, id };
      setDb((prev) => {
        const existingUser = prev.users.find((u) => u.linkedEntityId === id && u.role === 'FACULTY');
        const nextUsername =
          loginConfig?.username.trim() ||
          existingUser?.username ||
          buildUsernameFromEmail(nextFac.email, nextFac.facultyCode);
        const nextPassword = loginConfig?.password || existingUser?.password || 'Password123!';
        const nextActive = loginConfig?.isActive ?? existingUser?.isActive ?? true;

        const syncedUser: UserAccount = {
          id: existingUser?.id ?? generateId('usr'),
          username: nextUsername,
          email: nextFac.email,
          password: nextPassword,
          role: 'FACULTY',
          fullName: nextFac.fullName,
          avatarUrl: nextFac.profilePhoto,
          linkedEntityId: id,
          isActive: nextActive,
          lastLoginAt: existingUser?.lastLoginAt,
        };

        const nextUsers = existingUser
          ? prev.users.map((u) => (u.id === existingUser.id ? syncedUser : u))
          : [syncedUser, ...prev.users];

        let nextCourses = prev.courses;
        let nextTimetable = prev.timetable;
        if (assignedCourseIds !== undefined) {
          const assignedSet = new Set(assignedCourseIds);
          nextCourses = prev.courses.map((course) => {
            if (assignedSet.has(course.id)) {
              return course.facultyId === id ? course : { ...course, facultyId: id };
            }
            return course.facultyId === id ? { ...course, facultyId: undefined } : course;
          });
          nextTimetable = prev.timetable.map((slot) =>
            assignedSet.has(slot.courseId) ? { ...slot, facultyId: id } : slot
          );
        }

        return {
          ...prev,
          faculty: isEdit
            ? prev.faculty.map((f) => (f.id === id ? nextFac : f))
            : [nextFac, ...prev.faculty],
          users: nextUsers,
          courses: nextCourses,
          timetable: nextTimetable,
          auditLogs: appendAudit(
            prev,
            currentUser,
            isEdit ? 'Updated Faculty Profile & Login' : 'Added Faculty Member & Login',
            'Faculty',
            `${nextFac.facultyCode} · ${nextFac.fullName} (@${nextUsername})`
          ),
        };
      });
      notify('success', isEdit ? 'Faculty profile & login updated' : 'Faculty member & login added');
    },
    [currentUser, appendAudit, notify]
  );

  const deleteFaculty = useCallback(
    (facultyId: string) => {
      const target = db.faculty.find((f) => f.id === facultyId);
      setDb((prev) => ({
        ...prev,
        faculty: prev.faculty.filter((f) => f.id !== facultyId),
        users: prev.users.filter((u) => !(u.linkedEntityId === facultyId && u.role === 'FACULTY')),
        courses: prev.courses.map((c) => (c.facultyId === facultyId ? { ...c, facultyId: undefined } : c)),
        departments: prev.departments.map((d) =>
          d.headFacultyId === facultyId ? { ...d, headFacultyId: undefined } : d
        ),
        auditLogs: appendAudit(prev, currentUser, 'Removed Faculty', 'Faculty', target?.fullName ?? facultyId),
      }));
      notify('info', 'Faculty member and login removed');
    },
    [db.faculty, currentUser, appendAudit, notify]
  );

  const upsertDepartment = useCallback(
    (dept: Omit<Department, 'id'> & { id?: string }) => {
      const isEdit = Boolean(dept.id);
      const id = dept.id ?? generateId('dept');
      const nextDept: Department = { ...dept, id };
      setDb((prev) => ({
        ...prev,
        departments: isEdit
          ? prev.departments.map((d) => (d.id === id ? nextDept : d))
          : [...prev.departments, nextDept],
        auditLogs: appendAudit(
          prev,
          currentUser,
          isEdit ? 'Updated Department' : 'Created Department',
          'Departments',
          `${nextDept.code} · ${nextDept.name}`
        ),
      }));
      notify('success', isEdit ? 'Department updated' : 'Department created');
    },
    [currentUser, appendAudit, notify]
  );

  const deleteDepartment = useCallback(
    (deptId: string) => {
      const target = db.departments.find((d) => d.id === deptId);
      setDb((prev) => ({
        ...prev,
        departments: prev.departments.filter((d) => d.id !== deptId),
        auditLogs: appendAudit(prev, currentUser, 'Deleted Department', 'Departments', target?.name ?? deptId),
      }));
      notify('info', 'Department deleted');
    },
    [db.departments, currentUser, appendAudit, notify]
  );

  const upsertCourse = useCallback(
    (course: Omit<Course, 'id'> & { id?: string }) => {
      const isEdit = Boolean(course.id);
      const id = course.id ?? generateId('crs');
      const nextCourse: Course = { ...course, id };
      setDb((prev) => ({
        ...prev,
        courses: isEdit
          ? prev.courses.map((c) => (c.id === id ? nextCourse : c))
          : [nextCourse, ...prev.courses],
        auditLogs: appendAudit(
          prev,
          currentUser,
          isEdit ? 'Updated Course' : 'Created Course',
          'Courses',
          `${nextCourse.courseCode} · ${nextCourse.courseName}`
        ),
      }));
      notify('success', isEdit ? 'Course updated' : 'Course created', `${nextCourse.courseCode} · ${nextCourse.courseName}`);
    },
    [currentUser, appendAudit, notify]
  );

  const deleteCourse = useCallback(
    (courseId: string) => {
      const target = db.courses.find((c) => c.id === courseId);
      setDb((prev) => ({
        ...prev,
        courses: prev.courses.filter((c) => c.id !== courseId),
        enrollments: prev.enrollments.filter((e) => e.courseId !== courseId),
        attendance: prev.attendance.filter((a) => a.courseId !== courseId),
        marks: prev.marks.filter((m) => m.courseId !== courseId),
        timetable: prev.timetable.filter((t) => t.courseId !== courseId),
        auditLogs: appendAudit(prev, currentUser, 'Deleted Course', 'Courses', target?.courseCode ?? courseId),
      }));
      notify('info', 'Course deleted');
    },
    [db.courses, currentUser, appendAudit, notify]
  );

  const ensureTimetableSlotForCourse = useCallback(
    (timetable: TimetableSlot[], course: Course): TimetableSlot[] => {
      if (timetable.some((t) => t.courseId === course.id)) return timetable;
      const days: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
      const times: [string, string][] = [
        ['09:00', '10:30'],
        ['11:00', '12:30'],
        ['14:00', '15:30'],
        ['15:45', '17:15'],
      ];
      const idx = timetable.length;
      const dayOfWeek = days[idx % days.length];
      const [startTime, endTime] = times[Math.floor(idx / days.length) % times.length];
      const newSlot: TimetableSlot = {
        id: generateId('tt'),
        courseId: course.id,
        facultyId: course.facultyId ?? db.faculty[0]?.id ?? '',
        departmentId: course.departmentId,
        semester: course.semester,
        dayOfWeek,
        startTime,
        endTime,
        classroom: `Northbridge ${201 + (idx % 12)}`,
      };
      return [...timetable, newSlot];
    },
    [db.faculty]
  );

  const addEnrollment = useCallback(
    (studentId: string, courseId: string, semester: number, academicYear: string) => {
      const exists = db.enrollments.some(
        (e) => e.studentId === studentId && e.courseId === courseId && e.status === 'Enrolled'
      );
      if (exists) {
        notify('error', 'Already Enrolled', 'This student is already enrolled in the selected course.');
        return false;
      }
      const next: Enrollment = {
        id: generateId('enr'),
        studentId,
        courseId,
        semester,
        academicYear,
        enrolledDate: new Date().toISOString().slice(0, 10),
        status: 'Enrolled',
      };
      const student = db.students.find((s) => s.id === studentId);
      const course = db.courses.find((c) => c.id === courseId);
      setDb((prev) => ({
        ...prev,
        enrollments: [next, ...prev.enrollments],
        timetable: course ? ensureTimetableSlotForCourse(prev.timetable, course) : prev.timetable,
        auditLogs: appendAudit(
          prev,
          currentUser,
          'Enrolled Student',
          'Enrollment',
          `${student?.fullName ?? studentId} enrolled in ${course?.courseCode ?? courseId}`
        ),
      }));
      notify('success', 'Student enrolled in course');
      return true;
    },
    [db.enrollments, db.students, db.courses, currentUser, ensureTimetableSlotForCourse, appendAudit, notify]
  );

  const removeEnrollment = useCallback(
    (enrollmentId: string) => {
      setDb((prev) => ({
        ...prev,
        enrollments: prev.enrollments.filter((e) => e.id !== enrollmentId),
        auditLogs: appendAudit(prev, currentUser, 'Removed Enrollment', 'Enrollment', `Removed enrollment ${enrollmentId}`),
      }));
      notify('info', 'Enrollment removed');
    },
    [currentUser, appendAudit, notify]
  );

  const enrollSelfInCourse = useCallback(
    (courseId: string) => {
      if (!currentUser || currentUser.role !== 'STUDENT' || !currentUser.linkedEntityId) {
        notify('error', 'Student account required');
        return false;
      }
      const studentId = currentUser.linkedEntityId;
      const exists = db.enrollments.some(
        (e) => e.studentId === studentId && e.courseId === courseId && e.status === 'Enrolled'
      );
      if (exists) {
        notify('info', 'Already enrolled in this course');
        return false;
      }
      const student = db.students.find((s) => s.id === studentId);
      const course = db.courses.find((c) => c.id === courseId);
      if (!course) return false;

      const next: Enrollment = {
        id: generateId('enr'),
        studentId,
        courseId,
        semester: student?.semester ?? course.semester,
        academicYear: student?.academicYear ?? course.academicYear,
        enrolledDate: new Date().toISOString().slice(0, 10),
        status: 'Enrolled',
      };

      setDb((prev) => ({
        ...prev,
        enrollments: [next, ...prev.enrollments],
        timetable: ensureTimetableSlotForCourse(prev.timetable, course),
        auditLogs: appendAudit(
          prev,
          currentUser,
          'Student Enrolled in Course',
          'Courses',
          `${student?.studentCode ?? studentId} added ${course.courseCode} · ${course.courseName}`
        ),
      }));
      notify('success', 'Course Added', `${course.courseCode} · ${course.courseName} added to your schedule.`);
      return true;
    },
    [currentUser, db.enrollments, db.students, db.courses, ensureTimetableSlotForCourse, appendAudit, notify]
  );

  const dropSelfCourse = useCallback(
    (courseId: string) => {
      if (!currentUser || currentUser.role !== 'STUDENT' || !currentUser.linkedEntityId) return;
      const studentId = currentUser.linkedEntityId;
      const course = db.courses.find((c) => c.id === courseId);
      setDb((prev) => ({
        ...prev,
        enrollments: prev.enrollments.filter(
          (e) => !(e.studentId === studentId && e.courseId === courseId && e.status === 'Enrolled')
        ),
        auditLogs: appendAudit(
          prev,
          currentUser,
          'Student Dropped Course',
          'Courses',
          `Dropped ${course?.courseCode ?? courseId}`
        ),
      }));
      notify('info', 'Course Removed', `${course?.courseCode ?? 'Course'} removed from your enrolled courses.`);
    },
    [currentUser, db.courses, appendAudit, notify]
  );

  const saveAttendanceBatch = useCallback(
    (
      courseId: string,
      date: string,
      entries: { studentId: string; status: AttendanceRecord['status']; remarks?: string }[]
    ) => {
      if (!currentUser || currentUser.role !== 'FACULTY') {
        notify('error', 'Restricted Action', 'Attendance can only be marked by course faculty.');
        return;
      }
      const course = db.courses.find((c) => c.id === courseId);
      setDb((prev) => {
        const remaining = prev.attendance.filter(
          (a) => !(a.courseId === courseId && a.date === date && entries.some((e) => e.studentId === a.studentId))
        );
        const added: AttendanceRecord[] = entries.map((e) => ({
          id: generateId('att'),
          courseId,
          studentId: e.studentId,
          date,
          status: e.status,
          remarks: e.remarks,
          markedByUserId: currentUser.id,
        }));
        return {
          ...prev,
          attendance: [...added, ...remaining],
          auditLogs: appendAudit(
            prev,
            currentUser,
            'Recorded Attendance',
            'Attendance',
            `${course?.courseCode ?? courseId} · ${date} (${entries.length} students)`
          ),
        };
      });
      notify('success', 'Attendance saved', `${course?.courseCode ?? 'Course'} attendance updated for ${date}.`);
    },
    [currentUser, db.courses, appendAudit, notify]
  );

  const saveMarkEntry = useCallback(
    (entry: {
      studentId: string;
      courseId: string;
      semester: number;
      internalMarks: number;
      assignmentMarks: number;
      examMarks: number;
    }) => {
      if (!currentUser) return;
      const student = db.students.find((s) => s.id === entry.studentId);
      const course = db.courses.find((c) => c.id === entry.courseId);
      setDb((prev) => {
        const existingIdx = prev.marks.findIndex(
          (m) => m.studentId === entry.studentId && m.courseId === entry.courseId
        );
        const updatedRecord: MarkRecord = {
          id: existingIdx >= 0 ? prev.marks[existingIdx].id : generateId('mrk'),
          studentId: entry.studentId,
          courseId: entry.courseId,
          semester: entry.semester,
          internalMarks: entry.internalMarks,
          assignmentMarks: entry.assignmentMarks,
          examMarks: entry.examMarks,
          updatedByUserId: currentUser.id,
          updatedAt: new Date().toISOString(),
        };
        const nextMarks =
          existingIdx >= 0
            ? prev.marks.map((m, idx) => (idx === existingIdx ? updatedRecord : m))
            : [updatedRecord, ...prev.marks];
        return {
          ...prev,
          marks: nextMarks,
          auditLogs: appendAudit(
            prev,
            currentUser,
            'Updated Academic Marks',
            'Academics',
            `${course?.courseCode ?? entry.courseId} · ${student?.fullName ?? entry.studentId}`
          ),
        };
      });
      notify('success', 'Marks saved', `${student?.fullName ?? 'Student'} · ${course?.courseCode ?? ''}`);
    },
    [currentUser, db.students, db.courses, appendAudit, notify]
  );

  const saveMarkBatch = useCallback(
    (
      courseId: string,
      semester: number,
      entries: {
        studentId: string;
        internalMarks: number;
        assignmentMarks: number;
        examMarks: number;
      }[]
    ) => {
      if (!currentUser || entries.length === 0) return;
      const course = db.courses.find((c) => c.id === courseId);
      const now = new Date().toISOString();
      setDb((prev) => {
        let nextMarks = [...prev.marks];
        entries.forEach((entry) => {
          const existingIdx = nextMarks.findIndex(
            (m) => m.studentId === entry.studentId && m.courseId === courseId
          );
          const updatedRecord: MarkRecord = {
            id: existingIdx >= 0 ? nextMarks[existingIdx].id : generateId('mrk'),
            studentId: entry.studentId,
            courseId,
            semester,
            internalMarks: entry.internalMarks,
            assignmentMarks: entry.assignmentMarks,
            examMarks: entry.examMarks,
            updatedByUserId: currentUser.id,
            updatedAt: now,
          };
          if (existingIdx >= 0) {
            nextMarks[existingIdx] = updatedRecord;
          } else {
            nextMarks = [updatedRecord, ...nextMarks];
          }
        });
        return {
          ...prev,
          marks: nextMarks,
          auditLogs: appendAudit(
            prev,
            currentUser,
            'Saved Course Gradebook',
            'Academics',
            `${course?.courseCode ?? courseId} · updated marks for ${entries.length} students`
          ),
        };
      });
      notify('success', 'All Course Marks Saved', `${course?.courseCode ?? 'Course'} gradebook updated.`);
    },
    [currentUser, db.courses, appendAudit, notify]
  );

  const upsertTimetableSlot = useCallback(
    (slot: Omit<TimetableSlot, 'id'> & { id?: string }) => {
      const isEdit = Boolean(slot.id);
      const id = slot.id ?? generateId('tt');
      const nextSlot: TimetableSlot = { ...slot, id };
      setDb((prev) => ({
        ...prev,
        timetable: isEdit
          ? prev.timetable.map((t) => (t.id === id ? nextSlot : t))
          : [...prev.timetable, nextSlot],
        auditLogs: appendAudit(
          prev,
          currentUser,
          isEdit ? 'Updated Timetable Slot' : 'Added Timetable Slot',
          'Timetable',
          `${nextSlot.dayOfWeek} ${nextSlot.startTime}–${nextSlot.endTime} (${nextSlot.classroom})`
        ),
      }));
      notify('success', isEdit ? 'Timetable slot updated' : 'Timetable slot added');
    },
    [currentUser, appendAudit, notify]
  );

  const deleteTimetableSlot = useCallback(
    (slotId: string) => {
      setDb((prev) => ({
        ...prev,
        timetable: prev.timetable.filter((t) => t.id !== slotId),
        auditLogs: appendAudit(prev, currentUser, 'Removed Timetable Slot', 'Timetable', `Removed slot ${slotId}`),
      }));
      notify('info', 'Timetable slot removed');
    },
    [currentUser, appendAudit, notify]
  );

  const publishAnnouncement = useCallback(
    (ann: Omit<Announcement, 'id' | 'authorId' | 'authorName' | 'authorRole' | 'createdAt'>) => {
      if (!currentUser) return;
      const next: Announcement = {
        ...ann,
        id: generateId('ann'),
        authorId: currentUser.id,
        authorName: currentUser.fullName,
        authorRole: currentUser.role,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        announcements: [next, ...prev.announcements],
        auditLogs: appendAudit(prev, currentUser, 'Published Announcement', 'Announcements', next.title),
      }));
      notify('success', 'Announcement published', next.title);
    },
    [currentUser, appendAudit, notify]
  );

  const deleteAnnouncement = useCallback(
    (annId: string) => {
      setDb((prev) => ({
        ...prev,
        announcements: prev.announcements.filter((a) => a.id !== annId),
        auditLogs: appendAudit(prev, currentUser, 'Deleted Announcement', 'Announcements', `Deleted ${annId}`),
      }));
      notify('info', 'Announcement deleted');
    },
    [currentUser, appendAudit, notify]
  );

  const updateGradingConfig = useCallback(
    (config: GradingConfig) => {
      setDb((prev) => ({
        ...prev,
        gradingConfig: config,
        auditLogs: appendAudit(
          prev,
          currentUser,
          'Updated Grading Rules',
          'Settings',
          `Max marks ${config.maxInternal}/${config.maxAssignment}/${config.maxExam}, attendance threshold ${config.attendanceThreshold}%`
        ),
      }));
      notify('success', 'Grading configuration updated');
    },
    [currentUser, appendAudit, notify]
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      if (userId === currentUser?.id) {
        notify('error', 'Cannot deactivate active session user');
        return;
      }
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, isActive: !u.isActive } : u)),
        auditLogs: appendAudit(prev, currentUser, 'Toggled User Account Status', 'Settings', `User ${userId}`),
      }));
      notify('success', 'User account status updated');
    },
    [currentUser, appendAudit, notify]
  );

  const createOrUpdateUser = useCallback(
    (user: Omit<UserAccount, 'id'> & { id?: string }) => {
      const isEdit = Boolean(user.id);
      const id = user.id ?? generateId('usr');
      const nextUser: UserAccount = { ...user, id };
      setDb((prev) => ({
        ...prev,
        users: isEdit ? prev.users.map((u) => (u.id === id ? nextUser : u)) : [nextUser, ...prev.users],
        auditLogs: appendAudit(
          prev,
          currentUser,
          isEdit ? 'Updated User Account' : 'Created User Account',
          'Settings',
          `${nextUser.email} (${nextUser.role})`
        ),
      }));
      notify('success', isEdit ? 'User account updated' : 'User account created');
    },
    [currentUser, appendAudit, notify]
  );

  const resetAllPrototypeData = useCallback(() => {
    const fresh = resetDatabaseStorage();
    setDb(fresh);
    notify('info', 'Prototype dataset restored', 'All records reset to the initial Student Management dataset.');
  }, [notify]);

  return (
    <SmsContext.Provider
      value={{
        db,
        currentUser,
        activeModule,
        setActiveModule,
        focusedCourseId,
        setFocusedCourseId,
        toasts,
        notify,
        dismissToast,
        login,
        loginAsDemoRole,
        registerStudentAccount,
        registerFacultyAccount,
        logout,
        resetPasswordByIdentifier,
        updateUserProfile,
        upsertStudent,
        deleteStudent,
        toggleStudentStatus,
        upsertFaculty,
        deleteFaculty,
        upsertDepartment,
        deleteDepartment,
        upsertCourse,
        deleteCourse,
        addEnrollment,
        removeEnrollment,
        enrollSelfInCourse,
        dropSelfCourse,
        saveAttendanceBatch,
        saveMarkEntry,
        saveMarkBatch,
        upsertTimetableSlot,
        deleteTimetableSlot,
        publishAnnouncement,
        deleteAnnouncement,
        updateGradingConfig,
        toggleUserActive,
        createOrUpdateUser,
        resetAllPrototypeData,
      }}
    >
      {children}
    </SmsContext.Provider>
  );
}

export function useSms(): SmsContextValue {
  const ctx = useContext(SmsContext);
  if (!ctx) {
    throw new Error('useSms must be used within SmsProvider');
  }
  return ctx;
}
