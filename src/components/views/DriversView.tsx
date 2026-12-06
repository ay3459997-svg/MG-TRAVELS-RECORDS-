import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Edit3,
  IndianRupee,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AppDatabase,
  Booking,
  Driver,
  DriverAvailabilityStatus,
} from '../../types/models';
import {
  addDaysISO,
  daysBetween,
  formatDate,
  formatINR,
  getTodayISO,
  sanitizePhoneForTel,
} from '../../utils/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { BookingStatusLabel, DriverStatusLabel } from '../common/StatusText';

interface DriversViewProps {
  db: AppDatabase;
  globalSearch: string;
  openCreateTrigger?: number;
  onAddDriver: (d: Driver) => void;
  onUpdateDriver: (d: Driver) => void;
  onDeleteDriver: (id: string) => void;
  onAssignDriverToBooking: (booking: Booking, driverId: string) => { ok: boolean; error?: string };
  onPayDriver: (driver: Driver) => void;
  onWhatsAppDriver: (driver: Driver) => void;
  onOpenBooking: (b: Booking) => void;
}

const DRIVER_STATUSES: DriverAvailabilityStatus[] = [
  'Available',
  'On Trip',
  'On Leave',
  'Inactive',
];

export const DriversView: React.FC<DriversViewProps> = ({
  db,
  globalSearch,
  openCreateTrigger,
  onAddDriver,
  onUpdateDriver,
  onDeleteDriver,
  onAssignDriverToBooking,
  onPayDriver,
  onWhatsAppDriver,
  onOpenBooking,
}) => {
  const [search, setSearch] = useState('');
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(
    db.drivers[0] || null
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Driver | null>(null);
  const [assignBookingId, setAssignBookingId] = useState('');
  const [assignError, setAssignError] = useState('');

  const canManageStaff = db.settings.permissions.canManageStaff;
  const canManageAccounting = db.settings.permissions.canManageAccounting;
  const today = getTodayISO();

  const [form, setForm] = useState<Omit<Driver, 'id' | 'unavailableDates'>>({
    name: '',
    mobileNumber: '+91 ',
    whatsappNumber: '+91 ',
    address: '',
    drivingLicenceNumber: '',
    licenceExpiry: addDaysISO(today, 365),
    paymentMode: 'Salary',
    rateAmount: 22000,
    joiningDate: today,
    availabilityStatus: 'Available',
    notes: '',
  });

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0) {
      openCreateModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateTrigger]);

  const query = (search || globalSearch).trim().toLowerCase();
  const filteredDrivers = useMemo(() => {
    return db.drivers.filter((d) => {
      if (!query) return true;
      return (
        d.name.toLowerCase().includes(query) ||
        d.mobileNumber.toLowerCase().includes(query) ||
        d.drivingLicenceNumber.toLowerCase().includes(query)
      );
    });
  }, [db.drivers, query]);

  const unassignedBookings = useMemo(() => {
    return db.bookings.filter(
      (b) => !b.driverId && b.status !== 'Cancelled' && b.status !== 'Completed'
    );
  }, [db.bookings]);

  const openCreateModal = () => {
    if (!canManageStaff) return;
    setEditingId(null);
    setForm({
      name: '',
      mobileNumber: '+91 ',
      whatsappNumber: '+91 ',
      address: '',
      drivingLicenceNumber: '',
      licenceExpiry: addDaysISO(today, 365),
      paymentMode: 'Salary',
      rateAmount: 22000,
      joiningDate: today,
      availabilityStatus: 'Available',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (d: Driver) => {
    setEditingId(d.id);
    setForm({
      name: d.name,
      mobileNumber: d.mobileNumber,
      whatsappNumber: d.whatsappNumber,
      address: d.address,
      drivingLicenceNumber: d.drivingLicenceNumber,
      licenceExpiry: d.licenceExpiry,
      paymentMode: d.paymentMode,
      rateAmount: d.rateAmount,
      joiningDate: d.joiningDate,
      availabilityStatus: d.availabilityStatus,
      notes: d.notes,
    });
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageStaff || !form.name.trim() || !form.mobileNumber.trim()) return;
    if (editingId) {
      const existing = db.drivers.find((d) => d.id === editingId);
      const updated: Driver = {
        ...form,
        id: editingId,
        unavailableDates: existing?.unavailableDates || [],
        whatsappNumber: form.whatsappNumber.trim() || form.mobileNumber.trim(),
      };
      onUpdateDriver(updated);
      setSelectedDriver(updated);
    } else {
      const created: Driver = {
        ...form,
        id: `drv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        unavailableDates: [],
        whatsappNumber: form.whatsappNumber.trim() || form.mobileNumber.trim(),
      };
      onAddDriver(created);
      setSelectedDriver(created);
    }
    setFormOpen(false);
  };

  const activeDriver =
    (selectedDriver && db.drivers.find((d) => d.id === selectedDriver.id)) ||
    filteredDrivers[0] ||
    null;

  const calendarDays = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => addDaysISO(today, idx));
  }, [today]);

  const toggleUnavailableDate = (driver: Driver, iso: string) => {
    if (!canManageStaff) return;
    const exists = driver.unavailableDates.includes(iso);
    const updated: Driver = {
      ...driver,
      unavailableDates: exists
        ? driver.unavailableDates.filter((d) => d !== iso)
        : [...driver.unavailableDates, iso],
    };
    onUpdateDriver(updated);
    setSelectedDriver(updated);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search drivers by name, mobile, licence..."
            className="w-full h-10 pl-10 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          type="button"
          disabled={!canManageStaff}
          onClick={openCreateModal}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Driver</span>
        </button>
      </div>

      {!canManageStaff ? (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
          Driver management is read-only for the current staff permissions in Settings.
        </div>
      ) : null}

      {/* Main Split */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDrivers.map((d) => {
            const licDays = daysBetween(today, d.licenceExpiry);
            const drvBookings = db.bookings.filter((b) => b.driverId === d.id);
            const drvPaid = db.transactions
              .filter((t) => t.type === 'Expense' && t.driverId === d.id)
              .reduce((s, t) => s + t.amount, 0);
            const isSelected = activeDriver?.id === d.id;

            return (
              <div
                key={d.id}
                onClick={() => setSelectedDriver(d)}
                className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 shadow-xs cursor-pointer transition-colors space-y-3 ${
                  isSelected
                    ? 'border-blue-500 ring-1 ring-blue-500/20'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-display font-bold text-sm flex items-center justify-center shrink-0">
                      {d.name
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {d.name}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {d.mobileNumber}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                        DL: {d.drivingLicenceNumber}
                      </p>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <a
                      href={`tel:${sanitizePhoneForTel(d.mobileNumber)}`}
                      title={`Call ${d.name}`}
                      className="w-10 h-10 rounded-full bg-[#1D63ED] hover:bg-blue-700 text-white flex items-center justify-center shadow-xs transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onWhatsAppDriver(d)}
                      title={`WhatsApp ${d.name}`}
                      className="w-10 h-10 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white flex items-center justify-center shadow-xs transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2.5">
                    <DriverStatusLabel status={d.availabilityStatus} />
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {drvBookings.length} Trips · Paid {formatINR(drvPaid)}
                    </span>
                  </div>
                  {canManageStaff ? (
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openEditModal(d)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                        aria-label={`Edit ${d.name}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(d)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        aria-label={`Delete ${d.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : null}
                </div>

                {licDays <= 30 ? (
                  <div
                    className={`text-[11px] font-semibold ${
                      licDays < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {licDays < 0
                      ? `Licence expired ${Math.abs(licDays)}d ago (${formatDate(d.licenceExpiry, db.settings.dateFormat)})`
                      : `Licence expires ${formatDate(d.licenceExpiry, db.settings.dateFormat)} (${licDays}d left)`}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Driver Inspector: Availability Calendar, Assign to Booking, Payment & History */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-5">
          {activeDriver ? (
            (() => {
              const drvBookings = db.bookings
                .filter((b) => b.driverId === activeDriver.id)
                .sort((a, b) => b.travelDate.localeCompare(a.travelDate));
              const drvPayments = db.transactions.filter(
                (t) => t.type === 'Expense' && t.driverId === activeDriver.id
              );

              return (
                <>
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {activeDriver.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Joined {formatDate(activeDriver.joiningDate, db.settings.dateFormat)} ·{' '}
                        {activeDriver.paymentMode} ({formatINR(activeDriver.rateAmount)})
                      </p>
                    </div>
                    <DriverStatusLabel status={activeDriver.availabilityStatus} />
                  </div>

                  {/* Quick Pay Driver + Assign Booking */}
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={!canManageAccounting}
                      onClick={() => onPayDriver(activeDriver)}
                      className="w-full min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <IndianRupee className="w-4 h-4" />
                      <span>Record Driver Payment / Salary</span>
                    </button>

                    {unassignedBookings.length > 0 && canManageStaff ? (
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-200/80 dark:border-slate-700 space-y-2">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                          <span>Assign to Pending Booking</span>
                        </div>
                        <div className="flex gap-2">
                          <select
                            value={assignBookingId}
                            onChange={(e) => {
                              setAssignBookingId(e.target.value);
                              setAssignError('');
                            }}
                            className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          >
                            <option value="">Choose booking...</option>
                            {unassignedBookings.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.id} ({formatDate(b.travelDate, db.settings.dateFormat)})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!assignBookingId}
                            onClick={() => {
                              const bk = unassignedBookings.find(
                                (b) => b.id === assignBookingId
                              );
                              if (bk) {
                                const res = onAssignDriverToBooking(bk, activeDriver.id);
                                if (res.ok) {
                                  setAssignBookingId('');
                                  setAssignError('');
                                } else {
                                  setAssignError(res.error || 'Conflict prevented assignment.');
                                }
                              }
                            }}
                            className="px-3 h-9 rounded-lg bg-blue-600 disabled:opacity-40 text-white text-xs font-semibold"
                          >
                            Assign
                          </button>
                        </div>
                        {assignError ? (
                          <div className="text-[11px] font-medium text-red-600 dark:text-red-400">
                            {assignError}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {/* 14-Day Driver Availability Calendar */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        <span>Availability Calendar (Next 14 Days)</span>
                      </span>
                      <span className="text-[11px] text-slate-400">Tap day to toggle leave</span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {calendarDays.map((iso) => {
                        const dayNum = iso.slice(8, 10);
                        const hasTrip = drvBookings.some(
                          (b) =>
                            b.travelDate === iso &&
                            b.status !== 'Cancelled' &&
                            b.status !== 'Completed'
                        );
                        const isLeave = activeDriver.unavailableDates.includes(iso);

                        return (
                          <button
                            key={iso}
                            type="button"
                            onClick={() => toggleUnavailableDate(activeDriver, iso)}
                            title={`${iso}: ${
                              hasTrip ? 'Trip Scheduled' : isLeave ? 'Marked Leave' : 'Available'
                            }`}
                            className={`h-11 rounded-lg text-xs font-mono flex flex-col items-center justify-center border transition-colors ${
                              hasTrip
                                ? 'bg-blue-600 text-white border-blue-600'
                                : isLeave
                                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                            }`}
                          >
                            <span className="font-semibold">{dayNum}</span>
                            <span className="text-[9px] leading-none">
                              {hasTrip ? 'Trip' : isLeave ? 'Off' : 'Free'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Driver Booking History */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Driver Trip History ({drvBookings.length})
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {drvBookings.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onOpenBooking(b)}
                          className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                              {b.id}
                            </div>
                            <div className="truncate text-slate-600 dark:text-slate-300">
                              {formatDate(b.travelDate, db.settings.dateFormat)} · {b.dropAddress}
                            </div>
                          </div>
                          <BookingStatusLabel status={b.status} />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Driver Payments */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Payment History ({drvPayments.length})
                    </div>
                    {drvPayments.length === 0 ? (
                      <p className="text-xs text-slate-500">No payments recorded yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {drvPayments.map((t) => (
                          <div
                            key={t.id}
                            className="flex justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
                          >
                            <div>
                              <div className="font-medium">{t.notes || t.category}</div>
                              <div className="text-[11px] text-slate-400">
                                {formatDate(t.date, db.settings.dateFormat)} · {t.paymentMethod}
                              </div>
                            </div>
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {formatINR(t.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              );
            })()
          ) : (
            <div className="py-10 text-center text-sm text-slate-500">
              Select a driver to view availability calendar and trip history.
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Driver Modal */}
      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingId ? 'Edit Driver' : 'Add New Driver'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Driver Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Availability Status
                  </label>
                  <select
                    value={form.availabilityStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        availabilityStatus: e.target.value as DriverAvailabilityStatus,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {DRIVER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.mobileNumber}
                    onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    value={form.whatsappNumber}
                    onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Driving Licence No. *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.drivingLicenceNumber}
                    onChange={(e) =>
                      setForm({ ...form, drivingLicenceNumber: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Licence Expiry *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.licenceExpiry}
                    onChange={(e) => setForm({ ...form, licenceExpiry: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={form.joiningDate}
                    onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Payment Type
                  </label>
                  <select
                    value={form.paymentMode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paymentMode: e.target.value as 'Salary' | 'Daily',
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    <option value="Salary">Monthly Salary</option>
                    <option value="Daily">Daily Payment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.rateAmount}
                    onChange={(e) =>
                      setForm({ ...form, rateAmount: Number(e.target.value) || 0 })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {editingId ? 'Save Driver' : 'Add Driver'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove driver ${deleteTarget?.name}?`}
        description="This removes the driver profile from MG TRAVELS."
        confirmLabel="Remove Driver"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteDriver(deleteTarget.id);
            if (selectedDriver?.id === deleteTarget.id) setSelectedDriver(null);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
