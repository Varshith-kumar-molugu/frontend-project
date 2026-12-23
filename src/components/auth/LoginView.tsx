import React, { useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, GraduationCap, KeyRound, Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { ASSET_IMAGES } from '../../services/smsDatabase';
import { UserRole } from '../../types/sms';

export function LoginView() {
  const {
    db,
    login,
    loginAsDemoRole,
    registerStudentAccount,
    registerFacultyAccount,
    resetPasswordByIdentifier,
  } = useSms();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [registerRole, setRegisterRole] = useState<'STUDENT' | 'FACULTY'>('STUDENT');

  // Sign-in state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [adminNotice, setAdminNotice] = useState('');
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  // Student registration state
  const [stuForm, setStuForm] = useState({
    studentCode: `STU-2026-${String(db.students.length + 1).padStart(3, '0')}`,
    fullName: '',
    email: '',
    username: '',
    password: '',
    departmentId: db.departments[0]?.id ?? 'dept-cse',
    program: 'B.S. Computer Science',
    semester: 1,
    phone: '',
    guardianName: '',
    guardianPhone: '',
  });

  // Faculty registration state
  const [facForm, setFacForm] = useState({
    facultyCode: `FAC-${101 + db.faculty.length}`,
    fullName: '',
    email: '',
    username: '',
    password: '',
    departmentId: db.departments[0]?.id ?? 'dept-cse',
    designation: 'Assistant Professor',
    phone: '',
    officeRoom: '',
  });

  // Reset password state
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [heroError, setHeroError] = useState(false);

  const isDev = import.meta.env.DEV;

  const handleSubmitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter both your email/username and password.');
      return;
    }
    const result = login(identifier, password);
    if (!result.ok) {
      setError(result.error ?? 'Authentication failed.');
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (registerRole === 'STUDENT') {
      if (!stuForm.fullName.trim() || !stuForm.email.trim() || !stuForm.username.trim() || !stuForm.password) {
        setError('Full Name, Email, Username, and Password are required.');
        return;
      }
      const res = registerStudentAccount(stuForm);
      if (!res.ok) {
        setError(res.error ?? 'Unable to create student account.');
      }
      return;
    }

    if (!facForm.fullName.trim() || !facForm.email.trim() || !facForm.username.trim() || !facForm.password) {
      setError('Full Name, Email, Username, and Password are required.');
      return;
    }
    const res = registerFacultyAccount(facForm);
    if (!res.ok) {
      setError(res.error ?? 'Unable to create faculty account.');
    }
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetMessage('');
    if (!resetIdentifier.trim()) {
      setError('Enter your registered email or username.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const result = resetPasswordByIdentifier(resetIdentifier, newPassword);
    if (!result.ok) {
      setError(result.error ?? 'Unable to reset password.');
    } else {
      setResetMessage('Password updated. Return to sign in with your new credentials.');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const handleDemoFill = (role: UserRole) => {
    setError('');
    if (role === 'ADMIN') {
      const adminUser = db.users.find((u) => u.role === 'ADMIN' && u.isActive);
      setIdentifier(adminUser?.email ?? 'admin@northbridge.edu');
      setPassword('');
      setAdminNotice('Administrator sign-in requires entering the Administrator password.');
      setTimeout(() => passwordInputRef.current?.focus(), 0);
      return;
    }
    setAdminNotice('');
    loginAsDemoRole(role);
  };

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-12">
      {/* Left Architectural Campus Panel */}
      <div className="hidden lg:flex lg:col-span-7 relative bg-slate-900 overflow-hidden">
        {!heroError ? (
          <img
            src={ASSET_IMAGES.campusHero}
            alt="Campus atrium and library courtyard"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/25" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-display font-semibold tracking-tight">
              Student Management
            </span>
          </div>

          <div className="max-w-xl">
            <p className="text-xs font-medium text-indigo-200 tracking-wide mb-3">
              Academic Operations Platform
            </p>
            <h1 className="text-4xl font-display font-semibold tracking-tight text-white leading-tight [text-wrap:balance]">
              Student records, attendance, and academic outcomes in one structured workspace.
            </h1>
            <p className="text-sm text-slate-200 mt-4 leading-relaxed max-w-lg">
              Role-scoped access for institutional administrators, course faculty, and enrolled students across departments, grading policies, and semester schedules.
            </p>

            <div className="grid grid-cols-3 gap-6 mt-10 pt-8 border-t border-white/15">
              <div>
                <div className="text-2xl font-display font-semibold tabular-nums text-white">{db.departments.length}</div>
                <div className="text-xs text-slate-300 mt-1">Academic Departments</div>
              </div>
              <div>
                <div className="text-2xl font-display font-semibold tabular-nums text-white">75%</div>
                <div className="text-xs text-slate-300 mt-1">Attendance Threshold</div>
              </div>
              <div>
                <div className="text-2xl font-display font-semibold tabular-nums text-white">CSV & PDF</div>
                <div className="text-xs text-slate-300 mt-1">Official Report Exports</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 bg-white border-l border-slate-200 overflow-y-auto">
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center gap-2.5 lg:hidden mb-6">
            <div className="w-9 h-9 rounded-lg bg-indigo-900 text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="text-base font-display font-semibold text-slate-900">
              Student Management
            </span>
          </div>

          {mode !== 'reset' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('login');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('register');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register Student / Faculty
              </button>
            </div>
          )}

          {mode === 'login' ? (
            <>
              <div>
                <h2 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
                  Sign in to your account
                </h2>
                <p className="text-sm text-slate-500 mt-1.5">
                  Enter your institutional email or username to continue.
                </p>
              </div>

              {error && (
                <div className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                  {error}
                </div>
              )}

              {adminNotice && !error && (
                <div className="mt-5 p-3.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 font-medium flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span>{adminNotice}</span>
                </div>
              )}

              <form onSubmit={handleSubmitLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-identifier" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email or Username
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-identifier"
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. admin@northbridge.edu"
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setMode('reset');
                      }}
                      className="text-xs font-medium text-indigo-700 hover:text-indigo-900 transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={passwordInputRef}
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-11 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-indigo-800 hover:bg-indigo-900 text-white text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-700"
                >
                  Sign In
                </button>
              </form>

              {isDev && (
                <div className="mt-7 pt-5 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-800">
                      Development Demo Accounts
                    </span>
                    <span className="text-xs text-slate-500">Faculty & Student: <span className="font-mono">Password123!</span></span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDemoFill('ADMIN')}
                      className="flex items-center justify-between px-3.5 py-2 text-left bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-lg transition-colors"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Administrator</div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">admin@northbridge.edu</div>
                      </div>
                      <span className="text-xs font-medium text-indigo-800 whitespace-nowrap shrink-0">
                        Enter password
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoFill('FACULTY')}
                      className="flex items-center justify-between px-3.5 py-2 text-left bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-lg transition-colors"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Faculty · Dr. Elena Vance</div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">faculty@northbridge.edu</div>
                      </div>
                      <span className="text-xs font-medium text-indigo-800 whitespace-nowrap shrink-0">
                        Sign in
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoFill('STUDENT')}
                      className="flex items-center justify-between px-3.5 py-2 text-left bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-lg transition-colors"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Student</div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">student@northbridge.edu</div>
                      </div>
                      <span className="text-xs font-medium text-indigo-800 whitespace-nowrap shrink-0">
                        Sign in
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : mode === 'register' ? (
            <>
              <div>
                <h2 className="text-xl font-display font-semibold text-slate-900 tracking-tight">
                  Create {registerRole === 'STUDENT' ? 'Student' : 'Faculty'} Login
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {registerRole === 'STUDENT'
                    ? 'Your login and profile will be saved in the Administrator & Faculty Student Directory.'
                    : 'Your login and profile will be saved in the Administrator Faculty Directory.'}
                </p>
              </div>

              <div className="flex items-center gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setRegisterRole('STUDENT');
                  }}
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    registerRole === 'STUDENT'
                      ? 'bg-indigo-50 border-indigo-700 text-indigo-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Student Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setRegisterRole('FACULTY');
                  }}
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    registerRole === 'FACULTY'
                      ? 'bg-indigo-50 border-indigo-700 text-indigo-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Faculty Account
                </button>
              </div>

              {error && (
                <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3">
                {registerRole === 'STUDENT' ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Student ID *</label>
                        <input
                          type="text"
                          required
                          value={stuForm.studentCode}
                          onChange={(e) => setStuForm({ ...stuForm, studentCode: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={stuForm.fullName}
                          onChange={(e) => setStuForm({ ...stuForm, fullName: e.target.value })}
                          placeholder="e.g. Jordan Rivera"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Email *</label>
                        <input
                          type="email"
                          required
                          value={stuForm.email}
                          onChange={(e) => setStuForm({ ...stuForm, email: e.target.value })}
                          placeholder="j.rivera@northbridge.edu"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Username *</label>
                        <input
                          type="text"
                          required
                          value={stuForm.username}
                          onChange={(e) => setStuForm({ ...stuForm, username: e.target.value })}
                          placeholder="jrivera"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Department</label>
                        <select
                          value={stuForm.departmentId}
                          onChange={(e) => {
                            const dept = db.departments.find((d) => d.id === e.target.value);
                            setStuForm({
                              ...stuForm,
                              departmentId: e.target.value,
                              program: dept ? `B.S. ${dept.name}` : stuForm.program,
                            });
                          }}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {db.departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.code} · {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Semester</label>
                        <select
                          value={stuForm.semester}
                          onChange={(e) => setStuForm({ ...stuForm, semester: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                            <option key={s} value={s}>
                              Semester {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Phone</label>
                        <input
                          type="text"
                          value={stuForm.phone}
                          onChange={(e) => setStuForm({ ...stuForm, phone: e.target.value })}
                          placeholder="+1 (555) 000-1234"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Password *</label>
                        <input
                          type="password"
                          required
                          value={stuForm.password}
                          onChange={(e) => setStuForm({ ...stuForm, password: e.target.value })}
                          placeholder="Min 6 characters"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Faculty ID *</label>
                        <input
                          type="text"
                          required
                          value={facForm.facultyCode}
                          onChange={(e) => setFacForm({ ...facForm, facultyCode: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={facForm.fullName}
                          onChange={(e) => setFacForm({ ...facForm, fullName: e.target.value })}
                          placeholder="e.g. Dr. Arjun Mehta"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Email *</label>
                        <input
                          type="email"
                          required
                          value={facForm.email}
                          onChange={(e) => setFacForm({ ...facForm, email: e.target.value })}
                          placeholder="a.mehta@northbridge.edu"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Username *</label>
                        <input
                          type="text"
                          required
                          value={facForm.username}
                          onChange={(e) => setFacForm({ ...facForm, username: e.target.value })}
                          placeholder="amehta"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Department</label>
                        <select
                          value={facForm.departmentId}
                          onChange={(e) => setFacForm({ ...facForm, departmentId: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {db.departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.code} · {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Designation</label>
                        <input
                          type="text"
                          value={facForm.designation}
                          onChange={(e) => setFacForm({ ...facForm, designation: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Office Room</label>
                        <input
                          type="text"
                          value={facForm.officeRoom}
                          onChange={(e) => setFacForm({ ...facForm, officeRoom: e.target.value })}
                          placeholder="Turing Hall · 310"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Password *</label>
                        <input
                          type="password"
                          required
                          value={facForm.password}
                          onChange={(e) => setFacForm({ ...facForm, password: e.target.value })}
                          placeholder="Min 6 characters"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-800 hover:bg-indigo-900 text-white text-sm font-medium rounded-lg transition-colors mt-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Create {registerRole === 'STUDENT' ? 'Student' : 'Faculty'} Account & Sign In
                </button>
              </form>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setResetMessage('');
                  setMode('login');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-6"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>

              <div>
                <h2 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
                  Reset Password
                </h2>
                <p className="text-sm text-slate-500 mt-1.5">
                  Verify your institutional email or username and set a new password.
                </p>
              </div>

              {error && (
                <div className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                  {error}
                </div>
              )}

              {resetMessage && (
                <div className="mt-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                  {resetMessage}
                </div>
              )}

              <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="reset-id" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email or Username
                  </label>
                  <input
                    id="reset-id"
                    type="text"
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    placeholder="e.g. student@northbridge.edu"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <div>
                  <label htmlFor="reset-new-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
                    New Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-new-pw"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="reset-confirm-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    id="reset-confirm-pw"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-indigo-800 hover:bg-indigo-900 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  Update Password
                </button>
              </form>
            </>
          )}

          <p className="mt-8 text-xs text-slate-400">
            Local prototype storage active · Changes persist in this browser session.
          </p>
        </div>
      </div>
    </div>
  );
}
