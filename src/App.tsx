import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bot,
  CloudCog,
  Settings as SettingsIcon,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { DesktopSidebar } from './components/layout/DesktopSidebar';
import { MobileNav, QuickActionType } from './components/layout/MobileNav';
import { TopHeader } from './components/layout/TopHeader';
import { WhatsAppModal, WhatsAppPairContext } from './components/common/WhatsAppModal';
import { ReceiptModal } from './components/common/ReceiptModal';
import { DashboardView } from './components/views/DashboardView';
import { BookingsView } from './components/views/BookingsView';
import { CustomersView } from './components/views/CustomersView';
import { DriversView } from './components/views/DriversView';
import { VehiclesView } from './components/views/VehiclesView';
import { MoneyView } from './components/views/MoneyView';
import { ReportsView } from './components/views/ReportsView';
import { GoogleBackupView } from './components/views/GoogleBackupView';
import { NotificationsView } from './components/views/NotificationsView';
import { SettingsView } from './components/views/SettingsView';
import { AiAgentPanel } from './components/agent/AiAgentPanel';
import { useAppStore } from './store/useAppStore';
import {
  AppSection,
  Booking,
  Customer,
  Driver,
  TransactionType,
  Vehicle,
} from './types/models';
import {
  checkBookingConflicts,
  computeNotifications,
  getBookingPaidAmount,
  getBookingPaymentsMap,
  getBookingRemainingAmount,
} from './utils/calculations';
import {
  buildCustomerDetailsForDriverMessage,
  buildDriverDetailsForCustomerMessage,
} from './utils/whatsapp';
import {
  AgentChatMessage,
  AgentContent,
  AgentToolExecutors,
} from './utils/aiAgent';
import {
  GoogleAuthUser,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from './utils/googleWorkspace';

export default function App() {
  const store = useAppStore();
  const { db } = store;

  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [viewportIsMobile, setViewportIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  // Google / Gmail OAuth State (token kept strictly in memory inside googleWorkspace.ts)
  const [googleUser, setGoogleUser] = useState<GoogleAuthUser | null>(null);
  const [hasLiveToken, setHasLiveToken] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);

  // Cross-view triggers
  const [selectedBookingForView, setSelectedBookingForView] =
    useState<Booking | null>(null);
  const [selectedBookingIdForView, setSelectedBookingIdForView] =
    useState<string | null>(null);
  const [createBookingNonce, setCreateBookingNonce] = useState(0);
  const [createCustomerNonce, setCreateCustomerNonce] = useState(0);
  const [createDriverNonce, setCreateDriverNonce] = useState(0);
  const [createVehicleNonce, setCreateVehicleNonce] = useState(0);
  const [moneyModalTrigger, setMoneyModalTrigger] = useState<{
    nonce: number;
    type: TransactionType;
    bookingId?: string;
    driverId?: string;
    vehicleId?: string;
  } | null>(null);
  const [gmailPrefill, setGmailPrefill] = useState<{
    nonce: number;
    subject: string;
    body: string;
  } | null>(null);

  // WhatsApp & Receipt Modals
  const [waState, setWaState] = useState<{
    open: boolean;
    title: string;
    recipientLabel: string;
    recipientPhone: string;
    message: string;
    pairContext?: WhatsAppPairContext | null;
  }>({
    open: false,
    title: '',
    recipientLabel: '',
    recipientPhone: '',
    message: '',
    pairContext: null,
  });
  const [receiptBooking, setReceiptBooking] = useState<Booking | null>(null);
  const [agentDrawerOpen, setAgentDrawerOpen] = useState(false);
  const [agentMessages, setAgentMessages] = useState<AgentChatMessage[]>([]);
  const [agentHistory, setAgentHistory] = useState<AgentContent[]>([]);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(({ user, hasLiveToken: tokenLive }) => {
      setGoogleUser(user);
      setHasLiveToken(tokenLive);
      if (user?.email) {
        store.updateGoogleBackupSettings({ connectedEmail: user.email });
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = async (): Promise<string | null> => {
    setAuthLoading(true);
    setAuthBannerError(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setHasLiveToken(true);
      if (result.user.email) {
        store.updateGoogleBackupSettings({ connectedEmail: result.user.email });
      }
      return result.accessToken;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Allow popups and try again.';
      setAuthBannerError(msg);
      return null;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignOut = async (): Promise<void> => {
    await googleSignOut();
    setGoogleUser(null);
    setHasLiveToken(false);
    setAuthBannerError(null);
    store.updateGoogleBackupSettings({ connectedEmail: null });
  };

  useEffect(() => {
    const onResize = () => {
      setViewportIsMobile(window.innerWidth < 1024);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobileMode =
    db.settings.platformView === 'android'
      ? true
      : db.settings.platformView === 'windows'
        ? false
        : viewportIsMobile;

  const notifications = useMemo(() => computeNotifications(db), [db]);
  const paymentsMap = useMemo(() => getBookingPaymentsMap(db), [db]);

  const handleQuickAction = (action: QuickActionType) => {
    switch (action) {
      case 'new-booking':
        setActiveSection('bookings');
        setCreateBookingNonce((n) => n + 1);
        break;
      case 'add-customer':
        setActiveSection('customers');
        setCreateCustomerNonce((n) => n + 1);
        break;
      case 'add-driver':
        setActiveSection('drivers');
        setCreateDriverNonce((n) => n + 1);
        break;
      case 'add-vehicle':
        setActiveSection('vehicles');
        setCreateVehicleNonce((n) => n + 1);
        break;
      case 'receive-payment':
        setActiveSection('money');
        setMoneyModalTrigger({ nonce: Date.now(), type: 'Income' });
        break;
      case 'add-expense':
        setActiveSection('money');
        setMoneyModalTrigger({ nonce: Date.now(), type: 'Expense' });
        break;
    }
  };

  const handleShareWhatsApp = (
    type: 'to-driver' | 'to-customer',
    booking: Booking
  ) => {
    const customer = db.customers.find((c) => c.id === booking.customerId);
    const driver = db.drivers.find((d) => d.id === booking.driverId);
    const vehicle = db.vehicles.find((v) => v.id === booking.vehicleId);
    const remainingAmount = getBookingRemainingAmount(booking, paymentsMap);

    const toDriverMsg = buildCustomerDetailsForDriverMessage({
      booking,
      customer,
      vehicle,
      businessName: db.settings.businessName,
      dateFormat: db.settings.dateFormat,
    });
    const toCustomerMsg = buildDriverDetailsForCustomerMessage({
      booking,
      customer,
      driver,
      vehicle,
      businessName: db.settings.businessName,
      businessPhone: db.settings.phoneNumber,
      dateFormat: db.settings.dateFormat,
      remainingAmount,
    });

    const pairContext: WhatsAppPairContext = {
      bookingId: booking.id,
      initialDirection: type,
      toDriver: {
        recipientLabel: driver?.name || 'Driver',
        recipientPhone: driver?.whatsappNumber || driver?.mobileNumber || '',
        message: toDriverMsg,
      },
      toCustomer: {
        recipientLabel: customer?.fullName || 'Customer',
        recipientPhone: customer?.whatsappNumber || customer?.mobileNumber || '',
        message: toCustomerMsg,
      },
    };

    const initial = type === 'to-driver' ? pairContext.toDriver : pairContext.toCustomer;

    setWaState({
      open: true,
      title:
        type === 'to-driver'
          ? `Send Customer Details to Driver (${booking.id})`
          : `Send Driver Details to Customer (${booking.id})`,
      recipientLabel: initial.recipientLabel,
      recipientPhone: initial.recipientPhone,
      message: initial.message,
      pairContext,
    });
  };

  const handleWhatsAppCustomer = (c: Customer) => {
    setWaState({
      open: true,
      title: `WhatsApp ${c.fullName}`,
      recipientLabel: c.fullName,
      recipientPhone: c.whatsappNumber || c.mobileNumber,
      message: `Namaste ${c.fullName},\nGreetings from *${db.settings.businessName}*! How may we assist you with your upcoming cab requirement?`,
      pairContext: null,
    });
  };

  const handleWhatsAppDriver = (d: Driver) => {
    setWaState({
      open: true,
      title: `WhatsApp Driver ${d.name}`,
      recipientLabel: d.name,
      recipientPhone: d.whatsappNumber || d.mobileNumber,
      message: `Hello ${d.name},\nMessage from *${db.settings.businessName}* dispatch desk. Please confirm your availability for today's duty.`,
      pairContext: null,
    });
  };

  const handleOpenBooking = (b: Booking) => {
    setSelectedBookingForView(b);
    setSelectedBookingIdForView(b.id);
    setActiveSection('bookings');
  };

  const handleAssignDriverToBooking = (
    booking: Booking,
    driverId: string
  ): { ok: boolean; error?: string } => {
    const nextStatus =
      booking.vehicleId && (booking.status === 'Pending' || booking.status === 'Confirmed')
        ? 'Driver Assigned'
        : booking.status;

    const conflict = checkBookingConflicts(
      {
        travelDate: booking.travelDate,
        driverId,
        vehicleId: booking.vehicleId,
        status: nextStatus,
        excludeBookingId: booking.id,
      },
      db.bookings,
      db.drivers,
      db.vehicles
    );

    if (conflict.hasConflict) {
      return {
        ok: false,
        error:
          conflict.driverConflict ||
          conflict.vehicleConflict ||
          'Driver scheduling conflict detected.',
      };
    }

    store.updateBooking({
      ...booking,
      driverId,
      status: nextStatus,
    });
    return { ok: true };
  };

  const handleAddVehicleExpense = (vehicle: Vehicle) => {
    setActiveSection('money');
    setMoneyModalTrigger({
      nonce: Date.now(),
      type: 'Expense',
      vehicleId: vehicle.id,
    });
  };

  const handlePayDriver = (driver: Driver) => {
    setActiveSection('money');
    setMoneyModalTrigger({
      nonce: Date.now(),
      type: 'Expense',
      driverId: driver.id,
    });
  };

  const handleSendReportViaGmail = (subject: string, body: string) => {
    setGmailPrefill({ nonce: Date.now(), subject, body });
    setActiveSection('google');
  };

  const agentToolExecutors: AgentToolExecutors = {
    generateNextBookingId: store.generateNextBookingId,
    addBooking: store.addBooking,
    updateBooking: store.updateBooking,
    addCustomer: store.addCustomer,
    addDriver: store.addDriver,
    addVehicle: store.addVehicle,
    addTransaction: store.addTransaction,
    onNavigate: (sec, bookingId) => {
      if (sec === 'bookings' && bookingId) {
        const found = db.bookings.find((b) => b.id === bookingId) || null;
        setSelectedBookingForView(found);
        setSelectedBookingIdForView(bookingId);
      }
      setAgentDrawerOpen(false);
      setActiveSection(sec);
    },
    onOpenWhatsApp: (direction, booking) => {
      handleShareWhatsApp(direction, booking);
    },
  };

  const moreDestinations: Array<{
    id: AppSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'agent', label: 'AI Agent', icon: Bot },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'drivers', label: 'Drivers', icon: UserCog },
    { id: 'reports', label: 'Reports & Export', icon: BarChart3 },
    { id: 'google', label: 'Google Drive & Gmail', icon: CloudCog },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  const isAndroidPreviewFrame =
    db.settings.platformView === 'android' && !viewportIsMobile;

  const mainShell = (
    <div className="min-h-screen bg-[#F4F7FC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {!isMobileMode ? (
        <DesktopSidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          settings={db.settings}
          unreadNotifications={notifications.length}
          googleUser={googleUser}
          authLoading={authLoading}
          onGoogleSignIn={() => {
            void handleGoogleSignIn();
          }}
          onGoogleSignOut={() => {
            void handleGoogleSignOut();
          }}
          onTogglePlatformPreview={() =>
            store.updateSettings({
              platformView:
                db.settings.platformView === 'android' ? 'windows' : 'android',
            })
          }
        />
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <TopHeader
          isMobileMode={isMobileMode}
          activeSection={activeSection}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          settings={db.settings}
          unreadNotifications={notifications.length}
          googleUser={googleUser}
          hasLiveToken={hasLiveToken}
          authLoading={authLoading}
          onGoogleSignIn={() => {
            void handleGoogleSignIn();
          }}
          onOpenNotifications={() => setActiveSection('notifications')}
          onOpenGoogleBackup={() => setActiveSection('google')}
          onOpenAiAgent={() => {
            if (activeSection === 'agent') return;
            setAgentDrawerOpen((v) => !v);
          }}
          onNewBooking={() => handleQuickAction('new-booking')}
          onToggleTheme={() =>
            store.updateSettings({
              theme: db.settings.theme === 'dark' ? 'light' : 'dark',
            })
          }
          onSwitchToWindows={() =>
            store.updateSettings({ platformView: 'auto' })
          }
        />

        {authBannerError ? (
          <div className="mx-4 sm:mx-6 mt-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
            <span>{authBannerError}</span>
            <button
              type="button"
              onClick={() => setAuthBannerError(null)}
              className="font-semibold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        <main
          className={`flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto ${
            isMobileMode ? 'pb-24' : ''
          }`}
        >
          {activeSection === 'dashboard' ? (
            <DashboardView
              db={db}
              isMobileMode={isMobileMode}
              onNavigate={setActiveSection}
              onQuickAction={handleQuickAction}
              onOpenBookingDetail={handleOpenBooking}
              onShareWhatsApp={handleShareWhatsApp}
            />
          ) : null}

          {activeSection === 'agent' ? (
            <AiAgentPanel
              db={db}
              executors={agentToolExecutors}
              messages={agentMessages}
              setMessages={setAgentMessages}
              geminiHistory={agentHistory}
              setGeminiHistory={setAgentHistory}
            />
          ) : null}

          {activeSection === 'bookings' ? (
            <BookingsView
              db={db}
              isMobileMode={isMobileMode}
              globalSearch={globalSearch}
              initialSelectedBooking={selectedBookingForView}
              initialSelectedBookingId={selectedBookingIdForView}
              openCreateTrigger={createBookingNonce}
              generateNextBookingId={store.generateNextBookingId}
              onAddBooking={store.addBooking}
              onUpdateBooking={store.updateBooking}
              onDeleteBooking={store.deleteBooking}
              onReceivePaymentForBooking={(bk) => {
                setActiveSection('money');
                setMoneyModalTrigger({
                  nonce: Date.now(),
                  type: 'Income',
                  bookingId: bk.id,
                });
              }}
              onShareWhatsApp={handleShareWhatsApp}
              onPrintReceipt={(bk) => setReceiptBooking(bk)}
            />
          ) : null}

          {activeSection === 'customers' ? (
            <CustomersView
              db={db}
              globalSearch={globalSearch}
              openCreateTrigger={createCustomerNonce}
              onAddCustomer={store.addCustomer}
              onUpdateCustomer={store.updateCustomer}
              onDeleteCustomer={store.deleteCustomer}
              onOpenBooking={handleOpenBooking}
              onWhatsAppCustomer={handleWhatsAppCustomer}
            />
          ) : null}

          {activeSection === 'drivers' ? (
            <DriversView
              db={db}
              globalSearch={globalSearch}
              openCreateTrigger={createDriverNonce}
              onAddDriver={store.addDriver}
              onUpdateDriver={store.updateDriver}
              onDeleteDriver={store.deleteDriver}
              onAssignDriverToBooking={handleAssignDriverToBooking}
              onPayDriver={handlePayDriver}
              onWhatsAppDriver={handleWhatsAppDriver}
              onOpenBooking={handleOpenBooking}
            />
          ) : null}

          {activeSection === 'vehicles' ? (
            <VehiclesView
              db={db}
              globalSearch={globalSearch}
              openCreateTrigger={createVehicleNonce}
              onAddVehicle={store.addVehicle}
              onUpdateVehicle={store.updateVehicle}
              onDeleteVehicle={store.deleteVehicle}
              onAddVehicleExpense={handleAddVehicleExpense}
              onOpenBooking={handleOpenBooking}
            />
          ) : null}

          {activeSection === 'money' ? (
            <MoneyView
              db={db}
              globalSearch={globalSearch}
              openModalTrigger={moneyModalTrigger}
              onAddTransaction={store.addTransaction}
              onDeleteTransaction={store.deleteTransaction}
              onOpenBooking={handleOpenBooking}
            />
          ) : null}

          {activeSection === 'reports' ? (
            <ReportsView
              db={db}
              onSendReportViaGmail={handleSendReportViaGmail}
            />
          ) : null}

          {activeSection === 'google' ? (
            <GoogleBackupView
              db={db}
              prefilledEmail={gmailPrefill}
              googleUser={googleUser}
              hasLiveToken={hasLiveToken}
              authLoading={authLoading}
              onGoogleSignIn={handleGoogleSignIn}
              onGoogleSignOut={handleGoogleSignOut}
              onUpdateGoogleBackup={store.updateGoogleBackupSettings}
              onRestoreDatabase={store.restoreDatabase}
            />
          ) : null}

          {activeSection === 'notifications' ? (
            <NotificationsView
              db={db}
              onNavigate={(sec, targetId) => {
                if (sec === 'bookings' && targetId) {
                  const found = db.bookings.find((b) => b.id === targetId) || null;
                  setSelectedBookingForView(found);
                  setSelectedBookingIdForView(targetId);
                }
                setActiveSection(sec);
              }}
              onDismiss={store.dismissNotification}
              onRestoreAll={store.restoreNotifications}
            />
          ) : null}

          {activeSection === 'settings' ? (
            <SettingsView
              db={db}
              onUpdateSettings={store.updateSettings}
              onResetDemoData={store.resetDemoData}
              onNavigate={setActiveSection}
            />
          ) : null}
        </main>
      </div>

      {isMobileMode ? (
        <MobileNav
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          onOpenMoreSheet={() => setMoreSheetOpen(true)}
          onQuickAction={handleQuickAction}
        />
      ) : null}

      {/* Android More Navigation Sheet */}
      {isMobileMode && moreSheetOpen ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end"
          onClick={() => setMoreSheetOpen(false)}
        >
          <div
            className="w-full max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                All Modules
              </h3>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="p-2 rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pb-4">
              {moreDestinations.map((dest) => {
                const Icon = dest.icon;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      setActiveSection(dest.id);
                    }}
                    className={`min-h-[48px] px-3.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold border transition-colors ${
                      activeSection === dest.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{dest.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <WhatsAppModal
        open={waState.open}
        title={waState.title}
        recipientLabel={waState.recipientLabel}
        recipientPhone={waState.recipientPhone}
        initialMessage={waState.message}
        pairContext={waState.pairContext}
        onClose={() => setWaState((prev) => ({ ...prev, open: false }))}
      />

      <ReceiptModal
        open={Boolean(receiptBooking)}
        booking={receiptBooking}
        customer={
          receiptBooking
            ? db.customers.find((c) => c.id === receiptBooking.customerId)
            : undefined
        }
        driver={
          receiptBooking
            ? db.drivers.find((d) => d.id === receiptBooking.driverId)
            : undefined
        }
        vehicle={
          receiptBooking
            ? db.vehicles.find((v) => v.id === receiptBooking.vehicleId)
            : undefined
        }
        paidAmount={
          receiptBooking ? getBookingPaidAmount(receiptBooking, paymentsMap) : 0
        }
        remainingAmount={
          receiptBooking
            ? getBookingRemainingAmount(receiptBooking, paymentsMap)
            : 0
        }
        settings={db.settings}
        onClose={() => setReceiptBooking(null)}
      />

      {agentDrawerOpen && activeSection !== 'agent' ? (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex justify-end"
          onClick={() => setAgentDrawerOpen(false)}
        >
          <div
            className="w-full max-w-lg h-full bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <AiAgentPanel
              compact
              db={db}
              executors={agentToolExecutors}
              messages={agentMessages}
              setMessages={setAgentMessages}
              geminiHistory={agentHistory}
              setGeminiHistory={setAgentHistory}
              onClose={() => setAgentDrawerOpen(false)}
              onExpandFullView={() => {
                setAgentDrawerOpen(false);
                setActiveSection('agent');
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );

  if (isAndroidPreviewFrame) {
    return (
      <div className="min-h-screen bg-slate-200 dark:bg-slate-950 py-6 px-4 flex flex-col items-center justify-center">
        <div className="w-full max-w-[420px] h-[820px] max-h-[90vh] rounded-[36px] overflow-y-auto overflow-x-hidden border-[6px] border-slate-800 dark:border-slate-700 shadow-2xl bg-slate-50 dark:bg-slate-950 relative transform-gpu">
          {mainShell}
        </div>
      </div>
    );
  }

  return mainShell;
}
