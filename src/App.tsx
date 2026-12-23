/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { LoginView } from './components/auth/LoginView';
import { AdminDashboard } from './components/dashboards/AdminDashboard';
import { FacultyDashboard } from './components/dashboards/FacultyDashboard';
import { StudentDashboard } from './components/dashboards/StudentDashboard';
import { AppShell } from './components/layout/AppShell';
import { AcademicsModule } from './components/modules/AcademicsModule';
import { AnnouncementsModule } from './components/modules/AnnouncementsModule';
import { AttendanceModule } from './components/modules/AttendanceModule';
import { CoursesModule } from './components/modules/CoursesModule';
import { DepartmentsModule } from './components/modules/DepartmentsModule';
import { EnrollmentModule } from './components/modules/EnrollmentModule';
import { FacultyModule } from './components/modules/FacultyModule';
import { ProfileModule } from './components/modules/ProfileModule';
import { ReportsModule } from './components/modules/ReportsModule';
import { SettingsModule } from './components/modules/SettingsModule';
import { StudentsModule } from './components/modules/StudentsModule';
import { TimetableModule } from './components/modules/TimetableModule';
import { ROLE_PERMISSIONS, SmsProvider, useSms } from './context/SmsContext';

function SmsRouter() {
  const { currentUser, activeModule } = useSms();

  if (!currentUser) {
    return <LoginView />;
  }

  const permitted = ROLE_PERMISSIONS[currentUser.role];
  const safeModule = permitted.includes(activeModule) ? activeModule : 'dashboard';

  const renderModule = () => {
    switch (safeModule) {
      case 'dashboard':
        if (currentUser.role === 'ADMIN') return <AdminDashboard />;
        if (currentUser.role === 'FACULTY') return <FacultyDashboard />;
        return <StudentDashboard />;
      case 'students':
        return <StudentsModule />;
      case 'faculty':
        return <FacultyModule />;
      case 'departments':
        return <DepartmentsModule />;
      case 'courses':
        return <CoursesModule />;
      case 'enrollment':
        return <EnrollmentModule />;
      case 'attendance':
        return <AttendanceModule />;
      case 'academics':
        return <AcademicsModule />;
      case 'timetable':
        return <TimetableModule />;
      case 'reports':
        return <ReportsModule />;
      case 'announcements':
        return <AnnouncementsModule />;
      case 'settings':
        return <SettingsModule />;
      case 'profile':
        return <ProfileModule />;
      default:
        return <AdminDashboard />;
    }
  };

  return <AppShell>{renderModule()}</AppShell>;
}

export default function App() {
  return (
    <SmsProvider>
      <SmsRouter />
    </SmsProvider>
  );
}
