import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileBarChart2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { ROLE_PERMISSIONS, useSms } from '../../context/SmsContext';
import { calculateAttendanceStats } from '../../services/smsDatabase';
import { ModuleKey } from '../../types/sms';
import { Avatar } from '../ui/CommonUI';

interface NavItem {
  key: ModuleKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'students', label: 'Students', icon: GraduationCap },
  { key: 'faculty', label: 'Faculty', icon: Users },
  { key: 'departments', label: 'Departments', icon: Building2 },
  { key: 'courses', label: 'Courses', icon: BookOpen },
  { key: 'enrollment', label: 'Enrollment', icon: UserCheck },
  { key: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  { key: 'academics', label: 'Academics', icon: Award },
  { key: 'timetable', label: 'Timetable', icon: CalendarDays },
  { key: 'reports', label: 'Reports', icon: FileBarChart2 },
  { key: 'announcements', label: 'Announcements', icon: Megaphone },
  { key: 'settings', label: 'Settings', icon: Settings },
  { key: 'profile', label: 'My Profile', icon: UserCircle },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { db, currentUser, activeModule, setActiveModule, logout, toasts, dismissToast } = useSms();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  if (!currentUser) return null;

  const allowedKeys = ROLE_PERMISSIONS[currentUser.role];
  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => allowedKeys.includes(item.key));

  const currentNavLabel = ALL_NAV_ITEMS.find((i) => i.key === activeModule)?.label ?? 'Dashboard';

  // Global live search scoped strictly to user role permissions
  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];

    const items: { id: string; title: string; subtitle: string; module: ModuleKey }[] = [];

    if (currentUser.role === 'ADMIN' || currentUser.role === 'FACULTY') {
      const facultyCourses =
        currentUser.role === 'FACULTY'
          ? db.courses.filter((c) => c.facultyId === currentUser.linkedEntityId).map((c) => c.id)
          : [];
      const permittedStudents =
        currentUser.role === 'ADMIN'
          ? db.students
          : db.students.filter((s) =>
              db.enrollments.some((e) => e.studentId === s.id && facultyCourses.includes(e.courseId))
            );

      permittedStudents.forEach((s) => {
        if (s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q)) {
          items.push({
            id: s.id,
            title: s.fullName,
            subtitle: `${s.studentCode} · Sem ${s.semester}`,
            module: 'students',
          });
        }
      });
    }

    const permittedCourses =
      currentUser.role === 'ADMIN'
        ? db.courses
        : currentUser.role === 'FACULTY'
          ? db.courses.filter((c) => c.facultyId === currentUser.linkedEntityId)
          : db.courses.filter((c) =>
              db.enrollments.some(
                (e) => e.studentId === currentUser.linkedEntityId && e.courseId === c.id
              )
            );

    permittedCourses.forEach((c) => {
      if (c.courseCode.toLowerCase().includes(q) || c.courseName.toLowerCase().includes(q)) {
        items.push({
          id: c.id,
          title: `${c.courseCode} · ${c.courseName}`,
          subtitle: `Semester ${c.semester} · ${c.credits} Credits`,
          module: 'courses',
        });
      }
    });

    if (currentUser.role === 'ADMIN') {
      db.faculty.forEach((f) => {
        if (f.fullName.toLowerCase().includes(q) || f.facultyCode.toLowerCase().includes(q)) {
          items.push({
            id: f.id,
            title: f.fullName,
            subtitle: `${f.facultyCode} · ${f.designation}`,
            module: 'faculty',
          });
        }
      });
    }

    return items.slice(0, 7);
  }, [globalQuery, currentUser, db]);

  // Notifications: relevant announcements + attendance alerts
  const notifications = useMemo(() => {
    const list: { id: string; title: string; detail: string; target: ModuleKey; alert?: boolean }[] = [];

    if (currentUser.role === 'STUDENT' && currentUser.linkedEntityId) {
      const stuEnrollments = db.enrollments.filter((e) => e.studentId === currentUser.linkedEntityId);
      stuEnrollments.forEach((enr) => {
        const stats = calculateAttendanceStats(db.attendance, currentUser.linkedEntityId!, enr.courseId);
        if (stats.total > 0 && stats.percentage < db.gradingConfig.attendanceThreshold) {
          const course = db.courses.find((c) => c.id === enr.courseId);
          list.push({
            id: `att-warn-${enr.courseId}`,
            title: `Attendance below ${db.gradingConfig.attendanceThreshold}% in ${course?.courseCode ?? 'Course'}`,
            detail: `Current attendance is ${stats.percentage}% (${stats.present}/${stats.total} classes).`,
            target: 'attendance',
            alert: true,
          });
        }
      });
    }

    db.announcements.slice(0, 4).forEach((ann) => {
      list.push({
        id: ann.id,
        title: ann.title,
        detail: `${ann.authorName} · ${new Date(ann.createdAt).toLocaleDateString()}`,
        target: 'announcements',
      });
    });

    return list;
  }, [currentUser, db]);

  const roleLabel =
    currentUser.role === 'ADMIN'
      ? 'Administrator'
      : currentUser.role === 'FACULTY'
        ? 'Faculty'
        : 'Student';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-slate-950 text-slate-200 flex flex-col border-r border-slate-800 transition-all duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${sidebarCollapsed ? 'lg:w-[74px]' : 'w-64'}`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            {!sidebarCollapsed && (
              <span className="font-display font-semibold text-base text-white tracking-tight whitespace-nowrap">
                Student Management
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="p-1.5 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1" aria-label="Primary Navigation">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveModule(item.key);
                  setMobileMenuOpen(false);
                }}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 shrink-0">
          <button
            type="button"
            onClick={logout}
            title={sidebarCollapsed ? 'Sign Out' : undefined}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-900 hover:text-white transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Student Management</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {currentNavLabel}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Functional Quick Search */}
            <div className="relative hidden md:block w-64 lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search students, courses..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              {searchFocused && globalQuery.trim() !== '' && (
                <div className="absolute right-0 left-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">No matching records found.</div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {searchResults.map((res) => (
                        <li key={`${res.module}-${res.id}`}>
                          <button
                            type="button"
                            onMouseDown={() => {
                              setActiveModule(res.module);
                              setGlobalQuery('');
                            }}
                            className="w-full px-4 py-2.5 text-left hover:bg-slate-50 transition-colors"
                          >
                            <div className="text-xs font-semibold text-slate-900 truncate">{res.title}</div>
                            <div className="text-xs text-slate-500 truncate">{res.subtitle}</div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((o) => !o);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-indigo-700" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">Notifications & Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500">No recent notifications.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setActiveModule(n.target);
                            setNotificationsOpen(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors"
                        >
                          <div className={`text-xs font-semibold ${n.alert ? 'text-amber-700' : 'text-slate-900'}`}>
                            {n.title}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">{n.detail}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((o) => !o);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <Avatar src={currentUser.avatarUrl} name={currentUser.fullName} size="sm" />
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold text-slate-900 leading-tight whitespace-nowrap">
                    {currentUser.fullName}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight whitespace-nowrap">
                    {roleLabel}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden py-1">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <div className="text-xs font-semibold text-slate-900 truncate">{currentUser.fullName}</div>
                    <div className="text-xs text-slate-500 truncate">{currentUser.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModule('profile');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <UserCircle className="w-4 h-4 text-slate-400" />
                    Account & Profile
                  </button>
                  {currentUser.role === 'ADMIN' && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModule('settings');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      System Settings
                    </button>
                  )}
                  <div className="border-t border-slate-100 my-1" />
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-white border border-slate-200 shadow-lg"
          >
            <CheckCircle2
              className={`w-4 h-4 mt-0.5 shrink-0 ${
                t.type === 'error'
                  ? 'text-red-600'
                  : t.type === 'info'
                    ? 'text-indigo-700'
                    : 'text-emerald-600'
              }`}
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-900">{t.title}</div>
              {t.description && <div className="text-xs text-slate-500 mt-0.5">{t.description}</div>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
