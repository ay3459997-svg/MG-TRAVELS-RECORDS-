import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  Car,
  CheckCircle2,
  Clock,
  IndianRupee,
  MessageCircle,
  Plus,
  Receipt,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { AppDatabase, AppSection, Booking } from '../../types/models';
import {
  computeDashboardMetrics,
  computeMonthlyProfitSeries,
  computeRecentCashflowSeries,
  getBookingPaymentsMap,
  getBookingRemainingAmount,
} from '../../utils/calculations';
import { formatDate, formatINR, formatTime12h } from '../../utils/formatters';
import { AreaLineChart, DualEarningsBarChart } from '../common/FinancialCharts';
import { BookingStatusLabel } from '../common/StatusText';
import { QuickActionType } from '../layout/MobileNav';

interface DashboardViewProps {
  db: AppDatabase;
  isMobileMode: boolean;
  onNavigate: (section: AppSection) => void;
  onQuickAction: (action: QuickActionType) => void;
  onOpenBookingDetail: (booking: Booking) => void;
  onShareWhatsApp: (type: 'to-driver' | 'to-customer', booking: Booking) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  isMobileMode,
  onNavigate,
  onQuickAction,
  onOpenBookingDetail,
  onShareWhatsApp,
}) => {
  const [chartMode, setChartMode] = useState<'combined' | 'income' | 'expense' | 'profit'>('combined');
  const metrics = computeDashboardMetrics(db);
  const cashflowSeries = computeRecentCashflowSeries(db);
  const monthlySeries = computeMonthlyProfitSeries(db);
  const paymentsMap = getBookingPaymentsMap(db);

  const recentBookings = [...db.bookings]
    .sort((a, b) => b.travelDate.localeCompare(a.travelDate))
    .slice(0, 5);

  const quickActions: Array<{
    id: QuickActionType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    cardBg: string;
    iconBg: string;
  }> = [
    {
      id: 'new-booking',
      label: 'New Booking',
      icon: CalendarCheck,
      cardBg: 'bg-blue-50/90 hover:bg-blue-100/80 dark:bg-blue-950/35 dark:hover:bg-blue-900/50 border-blue-100 dark:border-blue-900/60',
      iconBg: 'bg-[#1D63ED] text-white',
    },
    {
      id: 'add-vehicle',
      label: 'Add Vehicle',
      icon: Car,
      cardBg: 'bg-amber-50/90 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:hover:bg-amber-900/40 border-amber-100 dark:border-amber-900/60',
      iconBg: 'bg-amber-500 text-white',
    },
    {
      id: 'add-customer',
      label: 'Add Customer',
      icon: UserPlus,
      cardBg: 'bg-emerald-50/90 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 border-emerald-100 dark:border-emerald-900/60',
      iconBg: 'bg-emerald-600 text-white',
    },
    {
      id: 'receive-payment',
      label: 'Receive Payment',
      icon: Receipt,
      cardBg: 'bg-teal-50/90 hover:bg-teal-100/80 dark:bg-teal-950/30 dark:hover:bg-teal-900/40 border-teal-100 dark:border-teal-900/60',
      iconBg: 'bg-teal-600 text-white',
    },
    {
      id: 'add-driver',
      label: 'Add Driver',
      icon: UserCog,
      cardBg: 'bg-indigo-50/90 hover:bg-indigo-100/80 dark:bg-indigo-950/35 dark:hover:bg-indigo-900/50 border-indigo-100 dark:border-indigo-900/60',
      iconBg: 'bg-indigo-600 text-white',
    },
    {
      id: 'add-expense',
      label: 'Add Expense',
      icon: Wallet,
      cardBg: 'bg-rose-50/90 hover:bg-rose-100/80 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 border-rose-100 dark:border-rose-900/60',
      iconBg: 'bg-rose-500 text-white',
    },
  ];

  // ANDROID MOBILE DASHBOARD LAYOUT
  if (isMobileMode) {
    return (
      <div className="space-y-4">
        {/* Top 2 Blue Gradient Hero Cards */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="text-left rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white p-4 shadow-sm"
          >
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
              <CalendarCheck className="w-4 h-4 text-white" />
            </div>
            <div className="mt-2.5 text-2xl font-bold font-mono tabular-nums">
              {metrics.totalBookings}
            </div>
            <div className="text-xs text-blue-100 font-medium">Total Bookings</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('money')}
            className="text-left rounded-2xl bg-gradient-to-br from-[#1D63ED] to-[#1E3A8A] text-white p-4 shadow-sm"
          >
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
              <IndianRupee className="w-4 h-4 text-white" />
            </div>
            <div className="mt-2.5 text-xl font-bold font-mono tabular-nums truncate">
              {formatINR(metrics.totalEarnings)}
            </div>
            <div className="text-xs text-blue-100 font-medium">Total Earnings</div>
          </button>
        </div>

        {/* 3 White Mini Status Cards */}
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 text-center shadow-xs"
          >
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
              <Calendar className="w-4 h-4" />
            </div>
            <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.todaysBookings}
            </div>
            <div className="text-[11px] text-slate-500">Today</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 text-center shadow-xs"
          >
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <Clock className="w-4 h-4" />
            </div>
            <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.upcomingBookings}
            </div>
            <div className="text-[11px] text-slate-500">Upcoming</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 text-center shadow-xs"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.completedBookings}
            </div>
            <div className="text-[11px] text-slate-500">Completed</div>
          </button>
        </div>

        {/* Financial & Fleet Compact Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('money')}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 text-left shadow-xs"
          >
            <div className="text-[11px] text-slate-500">Pending Payments</div>
            <div className="text-base font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {formatINR(metrics.pendingPayments)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('money')}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 text-left shadow-xs"
          >
            <div className="text-[11px] text-slate-500">
              Net Profit (Exp {formatINR(metrics.totalExpenses)})
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatINR(metrics.netProfit)}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2.5 text-center"
          >
            <div className="text-sm font-bold font-mono text-red-600">{metrics.cancelledBookings}</div>
            <div className="text-[10px] text-slate-500">Cancelled</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2.5 text-center"
          >
            <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">{metrics.totalCustomers}</div>
            <div className="text-[10px] text-slate-500">Customers</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('drivers')}
            className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2.5 text-center"
          >
            <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">{metrics.totalDrivers}</div>
            <div className="text-[10px] text-slate-500">Drivers</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('vehicles')}
            className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2.5 text-center"
          >
            <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">{metrics.totalVehicles}</div>
            <div className="text-[10px] text-slate-500">Vehicles</div>
          </button>
        </div>

        {/* Earnings Overview Area Line Chart */}
        <AreaLineChart
          title="Earnings Overview"
          headlineValue={formatINR(metrics.monthlyIncome)}
          data={cashflowSeries}
          metric="income"
        />

        {/* Quick Actions 3x2 Pastel Grid */}
        <div className="grid grid-cols-3 gap-2.5">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => onQuickAction(act.id)}
                className={`min-h-[82px] rounded-2xl border p-3 flex flex-col items-center justify-center gap-2 transition-colors ${act.cardBg}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-xs ${act.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 leading-tight text-center">
                  {act.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Recent Bookings Mobile Feed */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Recent Bookings
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentBookings.map((b) => {
              const cust = db.customers.find((c) => c.id === b.customerId);
              const isAssigned = Boolean(b.driverId || b.vehicleId);
              return (
                <div key={b.id} className="p-3.5 space-y-2">
                  <div
                    onClick={() => onOpenBookingDetail(b)}
                    className="flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Car className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 truncate">
                          {b.id} · {cust?.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {formatDate(b.travelDate, db.settings.dateFormat)}, {formatTime12h(b.pickupTime)}
                        </div>
                      </div>
                    </div>
                    <BookingStatusLabel status={b.status} />
                  </div>

                  {isAssigned ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onShareWhatsApp('to-driver', b)}
                        className="min-h-[36px] px-2 rounded-xl bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Customer to Driver</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onShareWhatsApp('to-customer', b)}
                        className="min-h-[36px] px-2 rounded-xl bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Driver to Customer</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // WINDOWS DESKTOP DASHBOARD LAYOUT (Matching Reference Screenshot)
  const topKpiCards = [
    {
      label: 'Total Bookings',
      value: metrics.totalBookings,
      icon: CalendarCheck,
      iconBox: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
      section: 'bookings' as AppSection,
    },
    {
      label: 'Completed',
      value: metrics.completedBookings,
      icon: CheckCircle2,
      iconBox: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      section: 'bookings' as AppSection,
    },
    {
      label: 'Upcoming',
      value: metrics.upcomingBookings,
      icon: Clock,
      iconBox: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      section: 'bookings' as AppSection,
    },
    {
      label: 'Cancelled',
      value: metrics.cancelledBookings,
      icon: XCircle,
      iconBox: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
      section: 'bookings' as AppSection,
    },
    {
      label: 'Customers',
      value: metrics.totalCustomers,
      icon: Users,
      iconBox: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
      section: 'customers' as AppSection,
    },
    {
      label: 'Drivers',
      value: metrics.totalDrivers,
      icon: UserCog,
      iconBox: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400',
      section: 'drivers' as AppSection,
    },
    {
      label: 'Vehicles',
      value: metrics.totalVehicles,
      icon: Car,
      iconBox: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
      section: 'vehicles' as AppSection,
    },
    {
      label: 'Total Earnings',
      value: formatINR(metrics.totalEarnings),
      icon: IndianRupee,
      iconBox: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      section: 'money' as AppSection,
    },
  ];

  const secondaryFinancialRow = [
    {
      label: "Today's Bookings",
      value: metrics.todaysBookings,
      icon: Calendar,
      tone: 'text-blue-600 dark:text-blue-400',
      section: 'bookings' as AppSection,
    },
    {
      label: 'Pending Payments',
      value: formatINR(metrics.pendingPayments),
      icon: Receipt,
      tone: 'text-amber-700 dark:text-amber-400',
      section: 'money' as AppSection,
    },
    {
      label: 'Total Expenses',
      value: formatINR(metrics.totalExpenses),
      icon: Wallet,
      tone: 'text-rose-600 dark:text-rose-400',
      section: 'money' as AppSection,
    },
    {
      label: 'Net Profit',
      value: formatINR(metrics.netProfit),
      icon: TrendingUp,
      tone:
        metrics.netProfit >= 0
          ? 'text-emerald-700 dark:text-emerald-400'
          : 'text-rose-600 dark:text-rose-400',
      section: 'money' as AppSection,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Dashboard
        </h2>
        <button
          type="button"
          onClick={() => onQuickAction('new-booking')}
          className="min-h-[38px] px-4 rounded-xl bg-[#1D63ED] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Booking</span>
        </button>
      </div>

      {/* 4x2 Main KPI Grid (Matching Reference Screenshot) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {topKpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.section)}
              className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs hover:border-blue-300 dark:hover:border-blue-700 transition-colors flex items-center gap-3.5"
            >
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBox}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
                  {card.value}
                </div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                  {card.label}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Secondary Financial & Today Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {secondaryFinancialRow.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.section)}
              className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-4 py-3.5 shadow-xs hover:border-blue-300 dark:hover:border-blue-700 transition-colors flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {item.label}
                </div>
                <div
                  className={`mt-0.5 text-lg font-bold font-mono tabular-nums ${item.tone}`}
                >
                  {item.value}
                </div>
              </div>
              <Icon className={`w-5 h-5 shrink-0 opacity-80 ${item.tone}`} />
            </button>
          );
        })}
      </section>

      {/* 3-Column Bottom Grid: Earnings Overview Chart + Quick Actions + Recent Bookings */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-5 flex flex-col">
          <DualEarningsBarChart
            title="Earnings Overview"
            data={chartMode === 'profit' ? monthlySeries : cashflowSeries}
            mode={chartMode}
            onModeChange={setChartMode}
          />
        </div>

        {/* Quick Actions 2x3 Pastel Grid */}
        <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Quick Actions
            </h3>
            <span className="text-xs text-slate-400">One-tap workflow</span>
          </div>
          <div className="grid grid-cols-2 gap-3 flex-1">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onQuickAction(act.id)}
                  className={`min-h-[58px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left transition-colors ${act.cardBg}`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${act.iconBg}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                    {act.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Bookings Compact Card */}
        <div className="xl:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Recent Bookings
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2.5 flex-1">
            {recentBookings.map((b) => {
              const rem = getBookingRemainingAmount(b, paymentsMap);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onOpenBookingDetail(b)}
                  className="w-full text-left p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Car className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 truncate">
                        {b.id}
                      </div>
                      <BookingStatusLabel status={b.status} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDate(b.travelDate, db.settings.dateFormat)}
                    </div>
                    <div className="text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {rem > 0 ? `Due ${formatINR(rem)}` : formatINR(b.bookingAmount)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
