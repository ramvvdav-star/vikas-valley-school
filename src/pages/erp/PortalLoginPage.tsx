import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, GraduationCap, KeyRound, ShieldCheck, Users } from 'lucide-react';
import { ErpRole, useErpAuth } from '../../context/ErpAuthContext';
import { useSiteData } from '../../context/SiteDataContext';
import { VVPS_ASSETS } from '../../data/schoolData';
import { usePageMeta } from '../../hooks/usePageMeta';

const ROLE_META: { role: ErpRole; title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { role: 'student', title: 'Student Portal', subtitle: 'Timetable, homework, marks & fees', icon: GraduationCap },
  { role: 'parent', title: 'Parent Portal', subtitle: 'Attendance, fees, PTM & messages', icon: Users },
  { role: 'teacher', title: 'Teacher Portal', subtitle: 'Attendance, marks & lesson plans', icon: BookOpen },
  { role: 'admin', title: 'Admin Portal', subtitle: 'School ERP, timetable AI & CMS', icon: ShieldCheck },
];

export default function PortalLoginPage() {
  const [searchParams] = useSearchParams();
  const initialRoleParam = searchParams.get('role');
  const initialRole: ErpRole =
    initialRoleParam === 'admin' || initialRoleParam === 'teacher' || initialRoleParam === 'parent'
      ? initialRoleParam
      : 'student';

  const { user, adminSetupState, login, bootstrapAdmin } = useErpAuth();
  const { schoolProfile } = useSiteData();
  const navigate = useNavigate();

  usePageMeta({
    title: `ERP Portal Sign-In | ${schoolProfile.name}`,
    description: `Sign in to the Student, Parent, Teacher, or Administration ERP Portal of ${schoolProfile.name}.`,
  });

  const [selectedRole, setSelectedRole] = useState<ErpRole>(initialRole);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [adminFullName, setAdminFullName] = useState('School Administrator');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetUser, setResetUser] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [resetStatus, setResetStatus] = useState('');

  useEffect(() => {
    if (user) {
      navigate(`/portal/${user.role}`, { replace: true });
    }
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const effectiveUsername = selectedRole === 'admin' && !username.trim() ? 'admin' : username.trim();
    const res = await login(effectiveUsername, password);
    setBusy(false);
    if (!res.ok || !res.user) {
      setError(res.error || 'Invalid credentials.');
      return;
    }
    navigate(`/portal/${res.user.role}`);
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Administrator password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPwd) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    const res = await bootstrapAdmin(adminFullName, password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Setup failed.');
      return;
    }
    navigate('/portal/admin');
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetStatus('');
    const res = await fetch('/api/erp/auth/reset-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: resetUser, note: resetNote }),
    });
    const data = await res.json();
    setResetStatus(data.message || data.error || 'Submitted.');
    if (res.ok) {
      setResetUser('');
      setResetNote('');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex flex-col justify-between">
      <div className="bg-[#14332B] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img
              src={VVPS_ASSETS.crest}
              alt={`${schoolProfile.name} Crest`}
              className="h-9 w-9 rounded-full object-cover bg-white"
            />
            <span className="font-serif text-base font-semibold text-white">{schoolProfile.name}</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-200 hover:text-white">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to School Website
          </Link>
        </div>
      </div>

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B8862D]">Unified School ERP</p>
              <h1 className="mt-1 font-serif text-3xl font-semibold text-[#14332B]">
                Four-Portal Access
              </h1>
              <p className="mt-2 text-sm text-[#4A5A54] leading-relaxed">
                Select your portal role to sign in with credentials assigned by School Administration.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              {ROLE_META.map((item) => {
                const Icon = item.icon;
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => {
                      setSelectedRole(item.role);
                      setError('');
                    }}
                    className={`p-4 rounded-md border text-left transition-colors flex items-start gap-3 ${
                      active
                        ? 'bg-[#14332B] text-white border-[#14332B]'
                        : 'bg-white text-[#14221E] border-[#E4DFD4] hover:border-[#14332B]/40'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${active ? 'text-[#D8A84E]' : 'text-[#1D5C48]'}`} />
                    <div>
                      <div className="font-serif text-base font-semibold">{item.title}</div>
                      <div className={`text-xs mt-0.5 ${active ? 'text-slate-200' : 'text-[#4A5A54]'}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E4DFD4] rounded-md p-6 sm:p-8 shadow-sm">
            {selectedRole === 'admin' && adminSetupState === 'needs_setup' ? (
              <form onSubmit={handleBootstrap} className="space-y-4">
                <div className="pb-3 border-b border-[#E4DFD4]">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#B8862D]">
                    First-Time Setup
                  </span>
                  <h2 className="font-serif text-2xl font-semibold text-[#14332B] mt-1">
                    Claim Administrator Account
                  </h2>
                  <p className="text-xs text-[#4A5A54] mt-1">
                    Create your initial School Administrator password (8+ characters) to unlock the ERP, Timetable Generator, and optional 1-click Demo Data Seeder.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#14221E] mb-1">Administrator Name</label>
                  <input
                    type="text"
                    required
                    value={adminFullName}
                    onChange={(e) => setAdminFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#14221E] mb-1">Create Password (8+ chars)</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#14221E] mb-1">Confirm Password</label>
                  <input
                    type="password"
                    required
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                  />
                </div>
                {error && <p className="text-xs text-red-700">{error}</p>}
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 bg-[#14332B] hover:bg-[#0C211C] text-white text-sm font-semibold rounded-md transition-colors"
                >
                  {busy ? 'Creating Account...' : 'Create Administrator Account'}
                </button>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="pb-3 border-b border-[#E4DFD4]">
                  <h2 className="font-serif text-2xl font-semibold text-[#14332B]">
                    Sign in to {ROLE_META.find((r) => r.role === selectedRole)?.title}
                  </h2>
                  <p className="text-xs text-[#4A5A54] mt-1">
                    {selectedRole === 'student' && 'Use your Student Admission Number (e.g. VVPS-2026-101) and password.'}
                    {selectedRole === 'parent' && 'Use your assigned Parent Username (e.g. vvps.parent1) and password.'}
                    {selectedRole === 'teacher' && 'Use your Faculty Username (e.g. vvps.teacher1) and password.'}
                    {selectedRole === 'admin' && 'Sign in with username "admin" and your administrator password.'}
                  </p>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label htmlFor="erpUsername" className="block text-xs font-medium text-[#14221E] mb-1">
                      {selectedRole === 'student' ? 'Admission Number' : 'Username'}
                    </label>
                    <input
                      id="erpUsername"
                      type="text"
                      required={selectedRole !== 'admin'}
                      value={selectedRole === 'admin' && !username ? 'admin' : username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={
                        selectedRole === 'student'
                          ? 'VVPS-2026-101'
                          : selectedRole === 'teacher'
                            ? 'vvps.teacher1'
                            : selectedRole === 'parent'
                              ? 'vvps.parent1'
                              : 'admin'
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                    />
                  </div>

                  <div>
                    <label htmlFor="erpPwd" className="block text-xs font-medium text-[#14221E] mb-1">
                      Password
                    </label>
                    <input
                      id="erpPwd"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D7D1C5] rounded-md"
                    />
                  </div>

                  {error && <p className="text-xs text-red-700">{error}</p>}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 bg-[#14332B] hover:bg-[#0C211C] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors"
                  >
                    {busy ? 'Signing In...' : `Access ${ROLE_META.find((r) => r.role === selectedRole)?.title}`}
                  </button>
                </form>

                <div className="pt-4 border-t border-[#E4DFD4] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setResetOpen(!resetOpen)}
                    className="inline-flex items-center gap-1.5 text-[#1D5C48] hover:underline"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Forgot password? Request Admin reset
                  </button>
                  <span className="text-[#4A5A54]">Demo users can be seeded inside Admin Portal</span>
                </div>

                {resetOpen && (
                  <form onSubmit={handleResetRequest} className="p-4 bg-[#F7F5F0] border border-[#E4DFD4] rounded-md space-y-3">
                    <div className="text-xs font-semibold text-[#14332B]">Request Password Reset</div>
                    <input
                      type="text"
                      required
                      value={resetUser}
                      onChange={(e) => setResetUser(e.target.value)}
                      placeholder="Admission No. or Username"
                      className="w-full px-3 py-2 text-xs bg-white border border-[#D7D1C5] rounded-md"
                    />
                    <input
                      type="text"
                      value={resetNote}
                      onChange={(e) => setResetNote(e.target.value)}
                      placeholder="Guardian name / contact note"
                      className="w-full px-3 py-2 text-xs bg-white border border-[#D7D1C5] rounded-md"
                    />
                    {resetStatus && <p className="text-xs text-[#1D5C48]">{resetStatus}</p>}
                    <button type="submit" className="px-4 py-2 bg-[#1D5C48] text-white text-xs font-semibold rounded-md">
                      Send Reset Request
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-[#4A5A54] border-t border-[#E4DFD4]">
        {schoolProfile.name} · Role-Authorized School ERP
      </footer>
    </div>
  );
}
