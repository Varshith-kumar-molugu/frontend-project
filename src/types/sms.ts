export type UserRole = 'ADMIN' | 'FACULTY' | 'STUDENT';

export type ModuleKey =
  | 'dashboard'
  | 'students'
  | 'faculty'
  | 'departments'
  | 'courses'
  | 'enrollment'
  | 'attendance'
  | 'academics'
  | 'timetable'
  | 'reports'
  | 'announcements'
  | 'settings'
  | 'profile';

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
  fullName: string;
  avatarUrl?: string;
  linkedEntityId?: string; // facultyId or studentId
  isActive: boolean;
  lastLoginAt?: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  headFacultyId?: string;
  establishedYear: number;
  totalSemesters: number;
  description: string;
}

export type StudentStatus = 'Active' | 'Inactive' | 'Graduated' | 'Suspended';
export type GenderOption = 'Female' | 'Male' | 'Non-Binary' | 'Prefer not to say';

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  profilePhoto?: string;
  dateOfBirth: string;
  gender: GenderOption;
  email: string;
  phone: string;
  address: string;
  departmentId: string;
  program: string;
  semester: number;
  academicYear: string;
  admissionDate: string;
  guardianName: string;
  guardianPhone: string;
  status: StudentStatus;
}

export interface Faculty {
  id: string;
  facultyCode: string;
  fullName: string;
  profilePhoto?: string;
  email: string;
  phone: string;
  departmentId: string;
  designation: string;
  qualification: string;
  officeRoom: string;
}

export interface Course {
  id: string;
  courseCode: string;
  courseName: string;
  departmentId: string;
  semester: number;
  credits: number;
  facultyId?: string;
  academicYear: string;
  description: string;
}

export type EnrollmentStatus = 'Enrolled' | 'Completed' | 'Dropped';

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  semester: number;
  academicYear: string;
  enrolledDate: string;
  status: EnrollmentStatus;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Leave';

export interface AttendanceRecord {
  id: string;
  courseId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  markedByUserId: string;
  remarks?: string;
}

export interface MarkRecord {
  id: string;
  studentId: string;
  courseId: string;
  semester: number;
  internalMarks: number;
  assignmentMarks: number;
  examMarks: number;
  updatedByUserId: string;
  updatedAt: string;
}

export interface GradeRule {
  grade: string;
  minPercent: number;
  gradePoints: number;
  label: string;
}

export interface GradingConfig {
  maxInternal: number;
  maxAssignment: number;
  maxExam: number;
  attendanceThreshold: number;
  scale: GradeRule[];
}

export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';

export interface TimetableSlot {
  id: string;
  courseId: string;
  facultyId: string;
  departmentId: string;
  semester: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  classroom: string;
}

export type AnnouncementAudience = 'All' | 'Department' | 'Course';
export type AnnouncementPriority = 'Normal' | 'Important' | 'Urgent';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  audienceType: AnnouncementAudience;
  targetId?: string;
  priority: AnnouncementPriority;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: UserRole;
  action: string;
  module: string;
  details: string;
}

export interface SmsDatabaseState {
  users: UserAccount[];
  departments: Department[];
  students: Student[];
  faculty: Faculty[];
  courses: Course[];
  enrollments: Enrollment[];
  attendance: AttendanceRecord[];
  marks: MarkRecord[];
  timetable: TimetableSlot[];
  announcements: Announcement[];
  auditLogs: AuditLog[];
  gradingConfig: GradingConfig;
}
