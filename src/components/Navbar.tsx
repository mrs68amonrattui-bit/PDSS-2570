import { useState } from 'react';
import { HeartPulse, LogOut, Menu, UserCheck, X } from 'lucide-react';
import type { MemberProfile } from '../types/pdss';

export type ActiveTab = 'assess' | 'result' | 'history' | 'dashboard';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  hasResult: boolean;
  member: MemberProfile | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onLogout: () => void;
}

export function Navbar({
  activeTab,
  onSelectTab,
  hasResult,
  member,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: ActiveTab; label: string; disabled?: boolean }[] = [
    { id: 'assess', label: 'ทำแบบประเมิน' },
    { id: 'result', label: 'ผลประเมิน', disabled: !hasResult },
    { id: 'history', label: 'ประวัติของฉัน' },
    { id: 'dashboard', label: 'แดชบอร์ดสถิติ' },
  ];

  const handleNavClick = (id: ActiveTab, disabled?: boolean) => {
    if (disabled) return;
    onSelectTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-950/10 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('assess')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 rounded-lg"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-pink-500 text-white shadow-sm">
            <HeartPulse className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-emerald-950">
            PDSS MindCare
          </span>
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="เมนูหลัก">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => handleNavClick(item.id, item.disabled)}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-500 ${
                  item.disabled
                    ? 'cursor-not-allowed text-emerald-950/30'
                    : isActive
                      ? 'text-pink-600 font-semibold'
                      : 'text-emerald-950/70 hover:text-emerald-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-gradient-to-r from-emerald-500 to-pink-500 rounded-full"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          {member ? (
            <div className="hidden sm:flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleNavClick('history')}
                className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-sm font-medium text-emerald-900 hover:bg-emerald-100/70 transition-colors whitespace-nowrap shrink-0"
                title="ตรวจสอบข้อมูลสมาชิก"
              >
                <UserCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{member.full_name}</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="flex items-center gap-1.5 rounded-lg border border-pink-200 bg-white px-3 py-1.5 text-sm font-medium text-pink-700 hover:bg-pink-50 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hidden sm:inline-flex items-center justify-center rounded-xl bg-pink-600 px-4 py-2 text-sm font-semibold text-white hover:bg-pink-700 transition-colors whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500"
            >
              เข้าสู่ระบบ
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-emerald-950/10 bg-white text-emerald-900 hover:bg-emerald-50"
            aria-label={mobileMenuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-emerald-950/10 bg-white px-4 py-4 space-y-2">
          <nav className="flex flex-col gap-1" aria-label="เมนูมือถือ">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => handleNavClick(item.id, item.disabled)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-sm font-medium text-left transition-colors ${
                    item.disabled
                      ? 'cursor-not-allowed text-emerald-950/30'
                      : isActive
                        ? 'bg-pink-50 text-pink-700 font-semibold'
                        : 'text-emerald-950/80 hover:bg-emerald-50'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.disabled && <span className="text-xs text-emerald-950/40">ยังไม่มีผล</span>}
                </button>
              );
            })}
          </nav>

          <div className="pt-2 border-t border-emerald-950/10 flex flex-col gap-2">
            {member ? (
              <>
                <div className="px-3.5 py-2 text-xs text-emerald-900/70">
                  สมาชิก: <span className="font-semibold text-emerald-950">{member.full_name}</span>{' '}
                  · @{member.username}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-4 text-sm font-semibold text-pink-700"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>ออกจากระบบ</span>
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuth('login');
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] items-center justify-center rounded-xl bg-pink-600 px-4 text-sm font-semibold text-white"
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuth('register');
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900"
                >
                  สมัครสมาชิก
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
