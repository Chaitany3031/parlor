import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import {
  Client,
  ClientPortalData,
  OwnerTab,
  PaymentRequest,
  PlatformSettings,
  ReceiptData,
  Salon,
  SalonAppointment,
  SalonNotification,
  SalonPayment,
  SalonReview,
  SalonService,
  SalonVisit,
  ServicePackage,
  Stylist,
  SaasPlan,
} from './types';
import { getErrorMessage, isMissingTableError, supabase } from './lib/supabase';
import { SiteCms } from './types/cms';
import { DEFAULT_SITE_CMS, mergeSiteCms } from './lib/defaultCms';
import { applySiteMeta } from './lib/applySiteMeta';
import { usePwaInstall } from './hooks/usePwaInstall';
import { ToastContainer, ToastItem, ToastType } from './components/Toast';
import { DatabaseSetupScreen } from './components/DatabaseSetupScreen';
import { LandingPage } from './components/LandingPage';
import { AuthPage } from './components/AuthPage';
import { ResetPasswordPage } from './components/ResetPasswordPage';
import { ClientPortal } from './components/ClientPortal';
import { SuspendedScreen } from './components/SuspendedScreen';
import { SuperAdminPanel } from './components/admin/SuperAdminPanel';
import { ReceiptModal } from './components/ReceiptModal';
import { ExploreSalons } from './components/marketplace/ExploreSalons';
import { PublicSalonDetail } from './components/marketplace/PublicSalonDetail';
import { OwnerShell } from './components/owner/OwnerShell';
import { OwnerDashboard } from './components/owner/OwnerDashboard';
import { ClientsView } from './components/owner/ClientsView';
import { AppointmentsView } from './components/owner/AppointmentsView';
import { FeesView } from './components/owner/FeesView';
import { CheckinDesk } from './components/owner/CheckinDesk';
import { ServicesView } from './components/owner/ServicesView';
import { StylistsView } from './components/owner/StylistsView';
import { PackagesView } from './components/owner/PackagesView';
import { NotificationsView } from './components/owner/NotificationsView';
import { ReportsView } from './components/owner/ReportsView';
import { SubscriptionView } from './components/owner/SubscriptionView';
import { SettingsView } from './components/owner/SettingsView';

type AppRoute =
  | 'boot'
  | 'setup'
  | 'landing'
  | 'explore'
  | 'salon_detail'
  | 'auth'
  | 'reset_password'
  | 'client'
  | 'admin'
  | 'owner';

function parsePathRoute(
  pathname: string
): { kind: 'explore' | 'salon_detail' | 'login' | 'signup' | 'client' | 'reset_password' | 'home'; code?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/explore' || clean === '/salons') return { kind: 'explore' };
  const salonMatch = clean.match(/^\/salon\/([a-zA-Z0-9_-]+)$/);
  if (salonMatch) return { kind: 'salon_detail', code: salonMatch[1].toUpperCase() };
  if (clean === '/login') return { kind: 'login' };
  if (clean === '/register' || clean === '/become-partner' || clean === '/signup') return { kind: 'signup' };
  if (clean === '/client') return { kind: 'client' };
  if (clean === '/reset-password') return { kind: 'reset_password' };
  return { kind: 'home' };
}

function getRecoveryHashKind(): 'invite' | 'recovery' | null {
  const hash = window.location.hash || '';
  if (hash.includes('type=invite')) return 'invite';
  if (hash.includes('type=recovery')) return 'recovery';
  return null;
}

function pushUrl(path: string) {
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
  }
}

export function App() {
  const [route, setRoute] = useState<AppRoute>('boot');
  const [selectedSalonCode, setSelectedSalonCode] = useState('');
  const [setupError, setSetupError] = useState<string | undefined>();
  const [checkingDb, setCheckingDb] = useState(false);

  const [authTab, setAuthTab] = useState<'login' | 'signup' | 'client'>('login');
  const [signupPlan, setSignupPlan] = useState<SaasPlan>('pro');
  const [recoveryKind, setRecoveryKind] = useState<'invite' | 'recovery'>('recovery');
  const [hasRecoverySession, setHasRecoverySession] = useState(false);

  const [userEmail, setUserEmail] = useState('');
  const [salon, setSalon] = useState<Salon | null>(null);
  const [activeTab, setActiveTab] = useState<OwnerTab>('dashboard');

  // Owner workspace data
  const [clients, setClients] = useState<Client[]>([]);
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [services, setServices] = useState<SalonService[]>([]);
  const [appointments, setAppointments] = useState<SalonAppointment[]>([]);
  const [payments, setPayments] = useState<SalonPayment[]>([]);
  const [visits, setVisits] = useState<SalonVisit[]>([]);
  const [notifications, setNotifications] = useState<SalonNotification[]>([]);
  const [reviews, setReviews] = useState<SalonReview[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [siteCms, setSiteCms] = useState<SiteCms>(DEFAULT_SITE_CMS);

  // Client portal state
  const [portalData, setPortalData] = useState<ClientPortalData | null>(null);

  // Shared UI
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(0);

  const pwa = usePwaInstall();

  const onToast = useCallback((type: ToastType, message: string) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, type, message }]);
    const duration = type === 'error' ? 7500 : 4500;
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const loadSalonData = useCallback(async (salonId: string) => {
    const [
      clientsRes,
      stylistsRes,
      pkgRes,
      svcRes,
      aptRes,
      payRes,
      visRes,
      notifRes,
      revRes,
      reqRes,
      setRes,
      salonRes,
    ] = await Promise.all([
      supabase.from('clients').select('*').eq('salon_id', salonId).order('created_at', { ascending: false }),
      supabase.from('stylists').select('*').eq('salon_id', salonId).order('created_at', { ascending: false }),
      supabase.from('service_packages').select('*').eq('salon_id', salonId).order('created_at', { ascending: true }),
      supabase.from('salon_services').select('*').eq('salon_id', salonId).order('created_at', { ascending: false }),
      supabase.from('salon_appointments').select('*').eq('salon_id', salonId).order('appointment_date', { ascending: false }),
      supabase.from('salon_payments').select('*').eq('salon_id', salonId).order('paid_at', { ascending: false }),
      supabase.from('salon_visits').select('*').eq('salon_id', salonId).order('checked_in_at', { ascending: false }),
      supabase.from('salon_notifications').select('*').eq('salon_id', salonId).order('created_at', { ascending: false }).limit(50),
      supabase.from('salon_reviews').select('*').eq('salon_id', salonId).order('created_at', { ascending: false }),
      supabase.from('salon_payment_requests').select('*').eq('salon_id', salonId).order('created_at', { ascending: false }),
      supabase.from('salon_platform_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('salons').select('*').eq('id', salonId).maybeSingle(),
    ]);

    const firstErr =
      salonRes.error ||
      clientsRes.error ||
      stylistsRes.error ||
      pkgRes.error ||
      svcRes.error ||
      aptRes.error ||
      payRes.error ||
      visRes.error ||
      notifRes.error ||
      revRes.error ||
      reqRes.error;
    if (firstErr) {
      onToast('error', `Sync warning: ${getErrorMessage(firstErr)}`);
    }

    if (salonRes.data) setSalon(salonRes.data as Salon);
    setClients((clientsRes.data as Client[]) || []);
    setStylists((stylistsRes.data as Stylist[]) || []);
    setPackages((pkgRes.data as ServicePackage[]) || []);
    setServices((svcRes.data as SalonService[]) || []);
    setAppointments((aptRes.data as SalonAppointment[]) || []);
    setPayments((payRes.data as SalonPayment[]) || []);
    setVisits((visRes.data as SalonVisit[]) || []);
    setNotifications((notifRes.data as SalonNotification[]) || []);
    setReviews((revRes.data as SalonReview[]) || []);
    setPaymentRequests((reqRes.data as PaymentRequest[]) || []);
    if (setRes.data) setPlatformSettings(setRes.data as PlatformSettings);
  }, [onToast]);

  const refreshOwnerWorkspace = useCallback(async () => {
    if (!salon) return;
    await loadSalonData(salon.id);
  }, [salon, loadSalonData]);

  // Real-time notifications subscription (replaces Spring Boot SockJS/STOMP WebSocket!)
  useEffect(() => {
    if (route !== 'owner' || !salon?.id) return;
    const channel = supabase
      .channel(`salon-notifs-${salon.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'salon_notifications',
          filter: `salon_id=eq.${salon.id}`,
        },
        (payload) => {
          const incoming = payload.new as SalonNotification;
          setNotifications((prev) => [incoming, ...prev]);
          onToast('info', `${incoming.title}: ${incoming.message}`);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [route, salon?.id, onToast]);

  const resolveAuthenticatedUser = useCallback(async (ignoreResetRoute = false) => {
    const parsed = parsePathRoute(window.location.pathname);
    const hashKind = getRecoveryHashKind();

    // Public shareable marketplace links always load cleanly without forcing sign-out
    if (parsed.kind === 'explore') {
      setRoute('explore');
      return;
    }
    if (parsed.kind === 'salon_detail' && parsed.code) {
      setSelectedSalonCode(parsed.code);
      setRoute('salon_detail');
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    // Handle password reset & admin invite links BEFORE auto-redirecting into dashboard
    if (!ignoreResetRoute && (parsed.kind === 'reset_password' || hashKind)) {
      if (hashKind) setRecoveryKind(hashKind);
      setHasRecoverySession(Boolean(session?.user));
      setRoute('reset_password');
      return;
    }

    if (!session?.user) {
      setSalon(null);
      setUserEmail('');
      if (parsed.kind === 'login') {
        setAuthTab('login');
        setRoute('auth');
      } else if (parsed.kind === 'signup') {
        setAuthTab('signup');
        setRoute('auth');
      } else if (parsed.kind === 'client') {
        setAuthTab('client');
        setRoute('auth');
      } else {
        setRoute('landing');
      }
      return;
    }

    setUserEmail(session.user.email || '');

    const { data: isAdmin, error: adminErr } = await supabase.rpc('check_is_salon_admin');
    if (adminErr && isMissingTableError(adminErr)) {
      setSetupError(adminErr.message);
      setRoute('setup');
      return;
    }

    if (isAdmin === true) {
      pushUrl('/admin');
      setRoute('admin');
      return;
    }

    const { data: salonRow, error: sErr } = await supabase
      .from('salons')
      .select('*')
      .eq('owner_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sErr && isMissingTableError(sErr)) {
      setSetupError(sErr.message);
      setRoute('setup');
      return;
    }

    if (!salonRow) {
      setAuthTab('signup');
      setRoute('auth');
      onToast('info', 'No salon found for this account yet. Create your parlour to start!');
      return;
    }

    setSalon(salonRow as Salon);
    await loadSalonData(salonRow.id);
    pushUrl('/salon-dashboard');
    setRoute('owner');
  }, [loadSalonData, onToast]);

  const checkDatabaseAndBoot = useCallback(async () => {
    setCheckingDb(true);
    setSetupError(undefined);
    try {
      const { data: settingsRow, error } = await supabase
        .from('salon_platform_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (error && isMissingTableError(error)) {
        setSetupError(error.message);
        setRoute('setup');
        return;
      }
      if (settingsRow) {
        const s = settingsRow as PlatformSettings;
        setPlatformSettings(s);
        const merged = mergeSiteCms(s.site_cms as Partial<SiteCms> | null);
        setSiteCms(merged);
        applySiteMeta(merged);
      }
      await resolveAuthenticatedUser();
    } catch (err) {
      const msg = getErrorMessage(err, 'Unable to reach Supabase.');
      setSetupError(msg);
      setRoute('setup');
    } finally {
      setCheckingDb(false);
    }
  }, [resolveAuthenticatedUser]);

  useEffect(() => {
    void checkDatabaseAndBoot();
  }, [checkDatabaseAndBoot]);

  // Keep UI clean if session expires or user opens a password recovery / invite link
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryKind('recovery');
        setHasRecoverySession(Boolean(session?.user));
        setRoute('reset_password');
        return;
      }
      if (event === 'SIGNED_IN' && getRecoveryHashKind()) {
        setRecoveryKind(getRecoveryHashKind() || 'recovery');
        setHasRecoverySession(Boolean(session?.user));
        setRoute('reset_password');
        return;
      }
      if (event === 'SIGNED_OUT' && !session) {
        setSalon(null);
        setUserEmail('');
        setRoute((prev) => (prev === 'owner' || prev === 'admin' ? 'landing' : prev));
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const onPop = () => {
      const parsed = parsePathRoute(window.location.pathname);
      if (parsed.kind === 'explore') setRoute('explore');
      else if (parsed.kind === 'salon_detail' && parsed.code) {
        setSelectedSalonCode(parsed.code);
        setRoute('salon_detail');
      } else if (parsed.kind === 'home' && !salon) {
        setRoute('landing');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [salon]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    setSalon(null);
    setUserEmail('');
    setPortalData(null);
    setClients([]);
    setPayments([]);
    setVisits([]);
    setAppointments([]);
    setNotifications([]);
    setReviews([]);
    setActiveTab('dashboard');
    pushUrl('/');
    setRoute('landing');
    onToast('info', 'Signed out cleanly.');
  }

  async function handleInstallApp() {
    const res = await pwa.install();
    if (res === 'installed') {
      onToast('success', 'ParlourDesk installed! Open it from your home screen.');
    } else if (res === 'unavailable') {
      onToast('info', 'On Android Chrome: tap Menu (⋮) → Add to Home screen. On iPhone: Share → Add to Home Screen.');
    }
  }

  function goExplore() {
    pushUrl('/explore');
    setRoute('explore');
  }

  function goSalonDetail(code: string) {
    setSelectedSalonCode(code.toUpperCase());
    pushUrl(`/salon/${code.toUpperCase()}`);
    setRoute('salon_detail');
  }

  function goAuth(mode: 'login' | 'signup' | 'client', plan: SaasPlan = 'pro') {
    setSignupPlan(plan);
    setAuthTab(mode);
    pushUrl(mode === 'signup' ? '/become-partner' : mode === 'client' ? '/client' : '/login');
    setRoute('auth');
  }

  function goLanding() {
    pushUrl('/');
    setRoute('landing');
  }

  const unreadNotifications = notifications.filter((n) => !n.is_read).length;

  if (route === 'boot') {
    return (
      <div className="hero-mesh flex min-h-screen flex-col items-center justify-center gap-4 text-white">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C] shadow-xl">
          <Sparkles className="h-7 w-7" />
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-white/70">
          <Loader2 className="h-4 w-4 animate-spin text-[#F2A7C3]" /> Launching ParlourDesk...
        </div>
      </div>
    );
  }

  return (
    <>
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />

      {route === 'setup' && (
        <DatabaseSetupScreen
          errorMessage={setupError}
          checking={checkingDb}
          onRecheck={() => void checkDatabaseAndBoot()}
        />
      )}

      {route === 'landing' && (
        <LandingPage
          cms={siteCms}
          onStartTrial={(plan = 'pro') => goAuth('signup', plan)}
          onLogin={(mode = 'owner') => goAuth(mode === 'client' ? 'client' : 'login')}
          onExplore={goExplore}
          canInstall={pwa.canInstall}
          onInstallApp={() => void handleInstallApp()}
        />
      )}

      {route === 'explore' && (
        <ExploreSalons
          onBack={goLanding}
          onOpenSalon={goSalonDetail}
          onOpenAuth={(mode) => goAuth(mode)}
        />
      )}

      {route === 'salon_detail' && selectedSalonCode && (
        <PublicSalonDetail
          salonCode={selectedSalonCode}
          onBack={goExplore}
          onToast={onToast}
        />
      )}

      {route === 'auth' && (
        <AuthPage
          initialTab={authTab}
          initialPlan={signupPlan}
          onBack={goLanding}
          onOwnerAuthSuccess={() => resolveAuthenticatedUser(true)}
          onClientPortalSuccess={(data) => {
            setPortalData(data);
            setRoute('client');
          }}
          onToast={onToast}
          canInstall={pwa.canInstall}
          onInstallApp={() => void handleInstallApp()}
        />
      )}

      {route === 'reset_password' && (
        <ResetPasswordPage
          isInvite={recoveryKind === 'invite'}
          hasSession={hasRecoverySession}
          onComplete={async () => {
            if (window.location.hash) {
              window.history.replaceState({}, '', window.location.pathname);
            }
            pushUrl('/');
            await resolveAuthenticatedUser(true);
          }}
          onRequestNewLink={() => goAuth('login')}
          onBackHome={goLanding}
          onToast={onToast}
        />
      )}

      {route === 'client' && portalData && (
        <ClientPortal
          data={portalData}
          onSignOut={() => {
            setPortalData(null);
            goLanding();
          }}
        />
      )}

      {route === 'admin' && (
        <SuperAdminPanel
          userEmail={userEmail}
          onSignOut={() => void handleSignOut()}
          onCmsUpdated={(updated) => {
            setSiteCms(updated);
            setPlatformSettings((prev) =>
              prev ? { ...prev, site_cms: updated as unknown as Record<string, unknown> } : prev
            );
            applySiteMeta(updated);
          }}
          onToast={onToast}
        />
      )}

      {route === 'owner' && salon && salon.status === 'suspended' && (
        <SuspendedScreen
          salon={salon}
          settings={platformSettings}
          onSignOut={() => void handleSignOut()}
          onToast={onToast}
        />
      )}

      {route === 'owner' && salon && salon.status !== 'suspended' && (
        <>
          {activeTab === 'checkin' ? (
            <CheckinDesk
              salon={salon}
              clients={clients}
              onBack={() => setActiveTab('dashboard')}
              onRefresh={refreshOwnerWorkspace}
            />
          ) : (
            <OwnerShell
              salon={salon}
              activeTab={activeTab}
              unreadNotifications={unreadNotifications}
              onSelectTab={setActiveTab}
              onSignOut={() => void handleSignOut()}
              canInstall={pwa.canInstall}
              onInstallApp={() => void handleInstallApp()}
            >
              {activeTab === 'dashboard' && (
                <OwnerDashboard
                  salon={salon}
                  clients={clients}
                  payments={payments}
                  visits={visits}
                  appointments={appointments}
                  onNavigate={setActiveTab}
                  onQuickCheckin={() => setActiveTab('checkin')}
                />
              )}
              {activeTab === 'clients' && (
                <ClientsView
                  salon={salon}
                  clients={clients}
                  services={services}
                  stylists={stylists}
                  packages={packages}
                  payments={payments}
                  visits={visits}
                  onRefresh={refreshOwnerWorkspace}
                  onShowReceipt={setReceipt}
                  onToast={onToast}
                />
              )}
              {activeTab === 'appointments' && (
                <AppointmentsView
                  salon={salon}
                  appointments={appointments}
                  clients={clients}
                  services={services}
                  stylists={stylists}
                  onRefresh={refreshOwnerWorkspace}
                  onToast={onToast}
                />
              )}
              {activeTab === 'fees' && (
                <FeesView
                  salon={salon}
                  clients={clients}
                  onRefresh={refreshOwnerWorkspace}
                  onShowReceipt={setReceipt}
                  onToast={onToast}
                />
              )}
              {activeTab === 'services' && (
                <ServicesView
                  salon={salon}
                  services={services}
                  onRefresh={refreshOwnerWorkspace}
                  onToast={onToast}
                />
              )}
              {activeTab === 'stylists' && (
                <StylistsView
                  salon={salon}
                  stylists={stylists}
                  clients={clients}
                  onRefresh={refreshOwnerWorkspace}
                  onToast={onToast}
                />
              )}
              {activeTab === 'packages' && (
                <PackagesView
                  salon={salon}
                  packages={packages}
                  onRefresh={refreshOwnerWorkspace}
                  onToast={onToast}
                />
              )}
              {activeTab === 'notifications' && (
                <NotificationsView
                  salon={salon}
                  notifications={notifications}
                  reviews={reviews}
                  onRefresh={refreshOwnerWorkspace}
                  onNavigate={setActiveTab}
                  onToast={onToast}
                />
              )}
              {activeTab === 'reports' && (
                <ReportsView salon={salon} clients={clients} payments={payments} />
              )}
              {activeTab === 'subscription' && (
                <SubscriptionView
                  salon={salon}
                  settings={platformSettings}
                  requests={paymentRequests}
                  onRefresh={refreshOwnerWorkspace}
                  onToast={onToast}
                />
              )}
              {activeTab === 'settings' && (
                <SettingsView
                  salon={salon}
                  platformSettings={platformSettings}
                  packages={packages}
                  onRefresh={refreshOwnerWorkspace}
                  onToast={onToast}
                  canInstall={pwa.canInstall}
                  onInstallApp={() => void handleInstallApp()}
                />
              )}
            </OwnerShell>
          )}
        </>
      )}
    </>
  );
}

export default App;
