import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppDatabase,
  Booking,
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '../../types/models';
import {
  computeDashboardMetrics,
  getBookingPaidAmount,
  getBookingPaymentsMap,
  getBookingRemainingAmount,
} from '../../utils/calculations';
import { formatDate, formatINR, getTodayISO } from '../../utils/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface MoneyViewProps {
  db: AppDatabase;
  globalSearch: string;
  openModalTrigger?: {
    nonce: number;
    type: TransactionType;
    bookingId?: string;
    driverId?: string;
    vehicleId?: string;
  } | null;
  onAddTransaction: (t: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onOpenBooking: (b: Booking) => void;
}

const INCOME_CATEGORIES: IncomeCategory[] = [
  'Booking Advance',
  'Remaining Payment',
  'Full Booking Payment',
  'Additional Income',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Driver Payment',
  'Fuel',
  'Maintenance',
  'Repair',
  'Toll',
  'Parking',
  'Insurance',
  'Other Expense',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Card',
  'Other',
];

export const MoneyView: React.FC<MoneyViewProps> = ({
  db,
  globalSearch,
  openModalTrigger,
  onAddTransaction,
  onDeleteTransaction,
  onOpenBooking,
}) => {
  const [tabFilter, setTabFilter] = useState<'All' | 'Income' | 'Expense' | 'Pending'>('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const [form, setForm] = useState<{
    date: string;
    type: TransactionType;
    category: IncomeCategory | ExpenseCategory;
    amount: number;
    paymentMethod: PaymentMethod;
    bookingId: string;
    driverId: string;
    vehicleId: string;
    referenceNo: string;
    notes: string;
  }>({
    date: getTodayISO(),
    type: 'Income',
    category: 'Remaining Payment',
    amount: 0,
    paymentMethod: 'UPI',
    bookingId: '',
    driverId: '',
    vehicleId: '',
    referenceNo: '',
    notes: '',
  });

  const metrics = useMemo(() => computeDashboardMetrics(db), [db]);
  const paymentsMap = useMemo(() => getBookingPaymentsMap(db), [db]);

  const canManageAccounting = db.settings.permissions.canManageAccounting;

  const openTransactionModal = (opts: {
    type: TransactionType;
    bookingId?: string;
    driverId?: string;
    vehicleId?: string;
  }) => {
    if (!canManageAccounting) return;
    const today = getTodayISO();
    let defaultAmt = 0;
    let defaultCat: IncomeCategory | ExpenseCategory =
      opts.type === 'Income' ? 'Remaining Payment' : 'Fuel';

    if (opts.type === 'Income' && opts.bookingId) {
      const bk = db.bookings.find((b) => b.id === opts.bookingId);
      if (bk) {
        defaultAmt = getBookingRemainingAmount(bk, paymentsMap);
        if (defaultAmt === bk.bookingAmount) defaultCat = 'Full Booking Payment';
      }
    } else if (opts.type === 'Expense' && opts.driverId) {
      defaultCat = 'Driver Payment';
      const drv = db.drivers.find((d) => d.id === opts.driverId);
      if (drv) defaultAmt = drv.paymentMode === 'Daily' ? drv.rateAmount : 2000;
    } else if (opts.type === 'Expense' && opts.vehicleId) {
      defaultCat = 'Maintenance';
    }

    setForm({
      date: today,
      type: opts.type,
      category: defaultCat,
      amount: defaultAmt,
      paymentMethod: 'UPI',
      bookingId: opts.bookingId || '',
      driverId: opts.driverId || '',
      vehicleId: opts.vehicleId || '',
      referenceNo: '',
      notes: '',
    });
    setModalOpen(true);
  };

  useEffect(() => {
    if (openModalTrigger && openModalTrigger.nonce > 0) {
      openTransactionModal(openModalTrigger);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openModalTrigger]);

  const pendingBookings = useMemo(() => {
    return db.bookings
      .map((b) => ({
        booking: b,
        remaining: getBookingRemainingAmount(b, paymentsMap),
        paid: getBookingPaidAmount(b, paymentsMap),
      }))
      .filter((x) => x.remaining > 0 && x.booking.status !== 'Cancelled');
  }, [db.bookings, paymentsMap]);

  const query = (search || globalSearch).trim().toLowerCase();
  const filteredTransactions = useMemo(() => {
    return db.transactions
      .filter((t) => {
        if (tabFilter === 'Income' && t.type !== 'Income') return false;
        if (tabFilter === 'Expense' && t.type !== 'Expense') return false;
        if (!query) return true;
        const hay = [
          t.id,
          t.category,
          t.paymentMethod,
          t.bookingId,
          t.referenceNo,
          t.notes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(query);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db.transactions, tabFilter, query]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAccounting || form.amount <= 0) return;
    const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
    const txn: Transaction = {
      id: `TXN-${Date.now().toString().slice(-6)}-${suffix}`,
      date: form.date,
      type: form.type,
      category: form.category,
      amount: Number(form.amount),
      paymentMethod: form.paymentMethod,
      bookingId: form.bookingId || undefined,
      driverId: form.driverId || undefined,
      vehicleId: form.vehicleId || undefined,
      referenceNo: form.referenceNo.trim() || undefined,
      notes: form.notes.trim() || `${form.category} (${form.paymentMethod})`,
      createdAt: getTodayISO(),
    };
    onAddTransaction(txn);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs text-slate-500">Daily Income</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(metrics.dailyIncome)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs text-slate-500">Monthly Income</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(metrics.monthlyIncome)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs text-slate-500">Total Expenses</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatINR(metrics.totalExpenses)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs text-slate-500">Pending Payments</div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {formatINR(metrics.pendingPayments)}
          </div>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs text-slate-500">Total Net Profit</div>
          <div
            className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
              metrics.netProfit >= 0
                ? 'text-blue-700 dark:text-blue-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatINR(metrics.netProfit)}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['All', 'Income', 'Expense', 'Pending'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTabFilter(t)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                tabFilter === t
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {t === 'Pending' ? `Pending (${pendingBookings.length})` : t}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
          <div className="relative min-w-[180px] max-w-xs flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ledger..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="button"
            disabled={!canManageAccounting}
            onClick={() => openTransactionModal({ type: 'Income' })}
            className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Receipt className="w-4 h-4" />
            <span>Receive Payment</span>
          </button>
          <button
            type="button"
            disabled={!canManageAccounting}
            onClick={() => openTransactionModal({ type: 'Expense' })}
            className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Wallet className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {!canManageAccounting ? (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
          Accounting ledger editing is read-only for the current staff permissions in Settings.
        </div>
      ) : null}

      {tabFilter === 'Pending' ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pending Customer Payments
            </h3>
            <p className="text-xs text-slate-500">
              Supports partial payments & multiple installments per booking
            </p>
          </div>
          {pendingBookings.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All active bookings are settled in full.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingBookings.map(({ booking, remaining, paid }) => {
                const cust = db.customers.find((c) => c.id === booking.customerId);
                return (
                  <div
                    key={booking.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenBooking(booking)}
                        className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {booking.id}
                      </button>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {cust?.fullName || 'N/A'} · {cust?.mobileNumber}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatDate(booking.travelDate, db.settings.dateFormat)} · Total{' '}
                        {formatINR(booking.bookingAmount)} · Paid {formatINR(paid)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-xs text-slate-500">Remaining</div>
                        <div className="text-base font-bold font-mono text-amber-700 dark:text-amber-400">
                          {formatINR(remaining)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canManageAccounting}
                        onClick={() =>
                          openTransactionModal({
                            type: 'Income',
                            bookingId: booking.id,
                          })
                        }
                        className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Collect</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Transaction History ({filteredTransactions.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Type & Category</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Linked To</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredTransactions.map((t) => {
                  const drv = t.driverId
                    ? db.drivers.find((d) => d.id === t.driverId)
                    : undefined;
                  const veh = t.vehicleId
                    ? db.vehicles.find((v) => v.id === t.vehicleId)
                    : undefined;
                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-4 text-xs font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {formatDate(t.date, db.settings.dateFormat)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {t.type === 'Income' ? (
                            <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4 text-red-600 shrink-0" />
                          )}
                          <div>
                            <div className="font-medium text-slate-900 dark:text-slate-100 text-xs">
                              {t.category}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {t.id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <div>{t.paymentMethod}</div>
                        {t.referenceNo ? (
                          <div className="text-[11px] font-mono text-slate-400">
                            {t.referenceNo}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {t.bookingId ? (
                          <span className="font-mono text-blue-600 dark:text-blue-400">
                            {t.bookingId}
                          </span>
                        ) : drv ? (
                          <span>{drv.name}</span>
                        ) : veh ? (
                          <span className="font-mono">{veh.registrationNumber}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-[220px] truncate">
                        {t.notes}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          t.type === 'Income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {t.type === 'Income' ? '+' : '-'}
                        {formatINR(t.amount)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canManageAccounting ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(t)}
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            aria-label={`Delete ${t.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Transaction Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {form.type === 'Income' ? 'Receive Payment' : 'Record Expense'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['Income', 'Expense'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        type: t,
                        category:
                          t === 'Income' ? 'Remaining Payment' : 'Fuel',
                      })
                    }
                    className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                      form.type === t
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as IncomeCategory | ExpenseCategory,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {(form.type === 'Income'
                      ? INCOME_CATEGORIES
                      : EXPENSE_CATEGORIES
                    ).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.amount || ''}
                    onChange={(e) =>
                      setForm({ ...form, amount: Number(e.target.value) || 0 })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paymentMethod: e.target.value as PaymentMethod,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Link to Booking (Optional)
                </label>
                <select
                  value={form.bookingId}
                  onChange={(e) => {
                    const bId = e.target.value;
                    const bk = db.bookings.find((b) => b.id === bId);
                    const rem = bk ? getBookingRemainingAmount(bk, paymentsMap) : 0;
                    setForm((prev) => ({
                      ...prev,
                      bookingId: bId,
                      amount:
                        prev.type === 'Income' && rem > 0 ? rem : prev.amount,
                    }));
                  }}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  <option value="">Not linked to a specific booking</option>
                  {db.bookings.map((b) => {
                    const cust = db.customers.find((c) => c.id === b.customerId);
                    const rem = getBookingRemainingAmount(b, paymentsMap);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.id} · {cust?.fullName} (Due: {formatINR(rem)})
                      </option>
                    );
                  })}
                </select>
              </div>

              {form.type === 'Expense' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Driver (Optional)
                    </label>
                    <select
                      value={form.driverId}
                      onChange={(e) => setForm({ ...form, driverId: e.target.value })}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                    >
                      <option value="">None</option>
                      {db.drivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Vehicle (Optional)
                    </label>
                    <select
                      value={form.vehicleId}
                      onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                    >
                      <option value="">None</option>
                      {db.vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.registrationNumber})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Reference / UPI ID
                  </label>
                  <input
                    type="text"
                    value={form.referenceNo}
                    onChange={(e) => setForm({ ...form, referenceNo: e.target.value })}
                    placeholder="UTR / Receipt No."
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Details..."
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Save Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete transaction ${deleteTarget?.id}?`}
        description="Deleting this entry will immediately recalculate booking balances and net profit."
        confirmLabel="Delete Transaction"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteTransaction(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
