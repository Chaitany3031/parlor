import { ReactNode } from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  IndianRupee,
  QrCode,
  Sparkles,
  Scissors,
  BookOpen,
  BarChart3,
  Bell,
  CreditCard,
  Settings,
  LogOut,
  Download,
  AlertTriangle,
} from 'lucide-react';
import { OwnerTab, Salon } from '../../types';
import { daysUntil } from '../../lib/format';

interface OwnerShellProps {
  salon: Salon;
  activeTab: OwnerTab;
  unreadNotifications: number;
  onSelectTab: (tab: OwnerTab) => void;
  onSignOut: () => void;
  canInstall: boolean;
  onInstallApp: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: OwnerTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'appointments', label: 'Bookings', icon: CalendarCheck },
  { id: 'fees', label: 'Fees & Dues', icon: IndianRupee },
  { id: 'checkin', label: 'Check-in Desk', icon: QrCode },
  { id: 'services', label: 'Services', icon: Sparkles },
  { id: 'stylists', label: 'Stylists', icon: Scissors },
  { id: 'packages', label: 'Care Plans', icon: BookOpen },
  { id: 'notifications', label: 'Alerts & Reviews', icon: Bell },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOBILE_TABS: OwnerTab[] = ['dashboard', 'clients', 'appointments', 'fees', 'settings'];

export function OwnerShell({
  salon,
  activeTab,
  unreadNotifications,
  onSelectTab,
  onSignOut,
  canInstall,
  onInstallApp,
  children,
}: OwnerShellProps) {
  const subRequired = salon.subscription_required !== false;
  const endDate = salon.status === 'active' ? salon.plan_ends_at : salon.trial_ends_at;
  const daysLeft = daysUntil(endDate);
  const isExpired = subRequired && (salon.status === 'expired' || daysLeft < 0);

  return (
    <div className="hero-mesh flex min-h-screen text-white">
      {/* Desktop Sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/8 bg-[#0D0A0F]/95 p-4 lg:flex">
        <div className="flex items-center gap-2.5 px-2 pb-5">
          {salon.logo_url ? (
            <img src={salon.logo_url} alt={salon.salon_name} className="h-9 w-9 rounded-xl object-cover border border-[#E8C67D]/30" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
              <Sparkles className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-white">ParlourDesk</p>
            <p className="truncate text-[10px] font-mono text-[#E8C67D]">{salon.salon_code}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-[#F2A7C3]/20 to-[#E8C67D]/10 text-[#F2A7C3] border border-[#F2A7C3]/25'
                    : 'text-white/65 hover:bg-white/[0.04] hover:text-white border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.id === 'notifications' && unreadNotifications > 0 && (
                  <span className="rounded-full bg-[#F2A7C3] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0B090C]">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 space-y-2 border-t border-white/8 pt-3">
          {canInstall && (
            <button
              onClick={onInstallApp}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F2A7C3]/35 bg-[#F2A7C3]/10 py-2 text-xs font-bold text-[#F2A7C3]"
            >
              <Download className="h-3.5 w-3.5" /> Install App
            </button>
          )}
          <button
            onClick={onSignOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-white/60 hover:bg-white/5 hover:text-rose-300 transition"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-white/8 bg-[#0B090C]/90 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="truncate font-display text-sm font-bold text-white">{salon.salon_name}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onSelectTab('notifications')}
              className="relative rounded-lg bg-white/8 p-2 text-[#F2A7C3]"
              aria-label="Alerts"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F2A7C3] px-1 text-[9px] font-extrabold text-[#0B090C]">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <button
              onClick={() => onSelectTab('checkin')}
              className="rounded-lg bg-white/8 p-2 text-[#E8C67D]"
              aria-label="Check-in desk"
            >
              <QrCode className="h-4 w-4" />
            </button>
            <button onClick={onSignOut} className="rounded-lg bg-white/8 p-2 text-white/65" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Mobile Quick Pill Subnav */}
        <div className="no-print flex gap-1.5 overflow-x-auto border-b border-white/6 px-4 py-2 lg:hidden">
          {NAV_ITEMS.filter((i) => !MOBILE_TABS.includes(i.id)).map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                activeTab === item.id
                  ? 'bg-[#F2A7C3] text-[#0B090C]'
                  : 'bg-white/[0.05] text-white/65'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Expired Banner */}
        {isExpired && activeTab !== 'subscription' && (
          <div className="no-print mx-4 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 lg:mx-8">
            <span className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
              Your {salon.status === 'trial' ? 'free trial' : 'subscription'} has expired. Renew to keep uninterrupted access.
            </span>
            <button
              onClick={() => onSelectTab('subscription')}
              className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-[#0B090C]"
            >
              Renew Now
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-white/10 bg-[#0D0A0F]/95 px-1 py-2 backdrop-blur-xl lg:hidden">
        {MOBILE_TABS.map((id) => {
          const item = NAV_ITEMS.find((x) => x.id === id)!;
          const Icon = item.icon;
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onSelectTab(id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition ${
                active ? 'text-[#F2A7C3]' : 'text-white/50'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label === 'Fees & Dues' ? 'Fees' : item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
