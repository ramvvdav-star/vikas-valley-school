import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Globe, KeyRound, LogOut, Menu, X } from 'lucide-react';
import { useErpAuth } from '../../context/ErpAuthContext';
import { useSiteData } from '../../context/SiteDataContext';
import { VVPS_ASSETS } from '../../data/schoolData';

export interface PortalNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface PortalShellProps {
  portalTitle: string;
  portalSubtitle: string;
  navItems: PortalNavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  notificationsTabId?: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}

export function PortalShell({
  portalTitle,
  portalSubtitle,
  navItems,
  activeTab,
  onTabChange,
  notificationsTabId = 'notifications',
  headerExtra,
  children,
}: PortalShellProps) {
  const { user, logout, unreadNotifications, changePassword } = useErpAuth();
  const { schoolProfile } = useSiteData();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    setSavingPwd(true);
    const res = await changePassword(curPwd, newPwd);
    setSavingPwd(false);
    if (res.ok) {
      setPwdMsg({ type: 'ok', text: 'Password updated successfully.' });
      setCurPwd('');
      setNewPwd('');
    } else {
      setPwdMsg({ type: 'err', text: res.error || 'Could not update password.' });
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#14332B] text-white">
      <div className="p-5 border-b border-white/10">
        <Link to="/" className="flex items-center gap-3 group">
          <img
            src={VVPS_ASSETS.crest}
            alt={`${schoolProfile.name} Crest`}
            className="h-10 w-10 rounded-full object-cover bg-white shrink-0 border border-white/20"
          />
          <div className="min-w-0">
            <div className="font-serif text-sm font-semibold tracking-tight text-white truncate">
              {schoolProfile.shortName}
            </div>
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D8A84E] truncate">
              {portalTitle}
            </div>
          </div>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label={`${portalTitle} Navigation`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onTabChange(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-xs font-medium transition-colors text-left ${
                active
                  ? 'bg-[#B8862D] text-white font-semibold'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-mono rounded tabular-nums shrink-0 ${
                    active ? 'bg-[#14332B] text-white' : 'bg-white/15 text-white'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-2 text-xs">
        <button
          type="button"
          onClick={() => {
            setPwdMsg(null);
            setPwdModalOpen(true);
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-slate-200 hover:bg-white/10 transition-colors"
        >
          <KeyRound className="w-3.5 h-3.5" />
          Change Password
        </button>
        <Link
          to="/"
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-slate-200 hover:bg-white/10 transition-colors"
        >
          <Globe className="w-3.5 h-3.5" />
          Public School Website
        </Link>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-red-200 hover:bg-red-500/20 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#14221E] flex">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#E4DFD4] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-xl">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close portal menu"
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-[#E4DFD4] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open portal navigation"
              className="lg:hidden p-2 rounded-md border border-[#E4DFD4] text-[#14332B]"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="min-w-0">
              <h1 className="font-serif text-base sm:text-lg font-semibold text-[#14332B] truncate">
                {portalSubtitle}
              </h1>
              <p className="text-xs text-[#4A5A54] truncate">
                {user?.fullName} ({user?.username})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={() => onTabChange(notificationsTabId)}
              aria-label="Notifications"
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E4DFD4] hover:border-[#14332B]/40 text-xs font-medium text-[#14332B] transition-colors whitespace-nowrap"
            >
              <Bell className="w-4 h-4 text-[#1D5C48]" />
              <span className="hidden sm:inline">Alerts</span>
              {unreadNotifications > 0 && (
                <span className="px-1.5 py-0.2 bg-[#B8862D] text-white text-[10px] font-mono rounded tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {pwdModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E4DFD4] rounded-md max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-[#14332B]">Update Account Password</h2>
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                className="text-xs text-[#4A5A54] hover:text-[#14332B]"
              >
                Close
              </button>
            </div>
            <form onSubmit={handlePasswordChange} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#4A5A54] mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={curPwd}
                  onChange={(e) => setCurPwd(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5A54] mb-1">New Password (8+ characters)</label>
                <input
                  type="password"
                  required
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D7D1C5] rounded-md"
                />
              </div>
              {pwdMsg && (
                <p className={`text-xs ${pwdMsg.type === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
                  {pwdMsg.text}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E4DFD4] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-4 py-2 text-xs font-semibold bg-[#14332B] text-white rounded-md"
                >
                  {savingPwd ? 'Updating...' : 'Save Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
