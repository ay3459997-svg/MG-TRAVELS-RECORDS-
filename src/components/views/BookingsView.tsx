import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Edit3,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppDatabase,
  Booking,
  BookingStatus,
  TripType,
} from '../../types/models';
import {
  checkBookingConflicts,
  getBookingPaidAmount,
  getBookingPaymentsMap,
  getBookingRemainingAmount,
} from '../../utils/calculations';
import { formatDate, formatINR, formatTime12h, getTodayISO } from '../../utils/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { BookingStatusLabel } from '../common/StatusText';
import { VehicleVisual } from '../common/VehicleVisual';

interface BookingsViewProps {
  db: AppDatabase;
  isMobileMode: boolean;
  globalSearch: string;
  initialSelectedBooking?: Booking | null;
  initialSelectedBookingId?: string | null;
  openCreateTrigger?: number;
  generateNextBookingId: () => string;
  onAddBooking: (b: Booking) => void;
  onUpdateBooking: (b: Booking) => void;
  onDeleteBooking: (id: string) => void;
  onReceivePaymentForBooking: (booking: Booking) => void;
  onShareWhatsApp: (type: 'to-driver' | 'to-customer', booking: Booking) => void;
  onPrintReceipt: (booking: Booking) => void;
  onQuickAddCustomer?: () => void;
}

const STATUS_OPTIONS: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Driver Assigned',
  'Ongoing',
  'Completed',
  'Cancelled',
];

const TRIP_TYPES: TripType[] = [
  'One Way',
  'Round Trip',
  'Local 8Hr/80Km',
  'Airport Transfer',
  'Outstation Multi-Day',
  'Corporate',
];

export const BookingsView: React.FC<BookingsViewProps> = ({
  db,
  isMobileMode,
  globalSearch,
  initialSelectedBooking,
  initialSelectedBookingId,
  openCreateTrigger,
  generateNextBookingId,
  onAddBooking,
  onUpdateBooking,
  onDeleteBooking,
  onReceivePaymentForBooking,
  onShareWhatsApp,
  onPrintReceipt,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(
    initialSelectedBooking || null
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Booking | null>(null);

  // Form State
  const [form, setForm] = useState<Booking>(() => ({
    id: generateNextBookingId(),
    bookingDate: getTodayISO(),
    travelDate: getTodayISO(),
    pickupTime: '09:00',
    customerId: db.customers[0]?.id || '',
    driverId: '',
    vehicleId: '',
    pickupAddress: '',
    dropAddress: '',
    stops: [],
    tripType: 'Outstation Multi-Day',
    totalKm: 120,
    bookingAmount: 4500,
    advancePayment: 1000,
    status: 'Pending',
    notes: '',
    createdAt: getTodayISO(),
    updatedAt: getTodayISO(),
  }));
  const [stopInput, setStopInput] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (initialSelectedBooking) {
      setSelectedBooking(initialSelectedBooking);
    }
  }, [initialSelectedBooking]);

  useEffect(() => {
    if (initialSelectedBookingId) {
      const matched = db.bookings.find((b) => b.id === initialSelectedBookingId);
      if (matched) {
        setSelectedBooking(matched);
      }
    }
  }, [initialSelectedBookingId, db.bookings]);

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0) {
      openCreateModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateTrigger]);

  const paymentsMap = useMemo(() => getBookingPaymentsMap(db), [db]);

  const openCreateModal = (prefill?: Partial<Booking>) => {
    const today = getTodayISO();
    setEditingId(null);
    setFormError('');
    setStopInput('');
    setForm({
      id: generateNextBookingId(),
      bookingDate: today,
      travelDate: today,
      pickupTime: '09:00',
      customerId: db.customers[0]?.id || '',
      driverId: '',
      vehicleId: '',
      pickupAddress: '',
      dropAddress: '',
      stops: [],
      tripType: 'One Way',
      totalKm: 100,
      bookingAmount: 3500,
      advancePayment: 1000,
      status: 'Confirmed',
      notes: '',
      createdAt: today,
      updatedAt: today,
      ...prefill,
    });
    setFormOpen(true);
  };

  const openEditModal = (b: Booking) => {
    setEditingId(b.id);
    setFormError('');
    setStopInput('');
    setForm({ ...b, stops: [...b.stops] });
    setFormOpen(true);
  };

  const handleDuplicate = (b: Booking) => {
    const today = getTodayISO();
    openCreateModal({
      ...b,
      id: generateNextBookingId(),
      bookingDate: today,
      travelDate: today,
      driverId: '',
      vehicleId: '',
      advancePayment: 0,
      status: 'Confirmed',
      notes: `Duplicated from ${b.id}. ${b.notes}`.trim(),
      createdAt: today,
      updatedAt: today,
    });
  };

  const liveConflict = useMemo(() => {
    return checkBookingConflicts(
      {
        travelDate: form.travelDate,
        driverId: form.driverId,
        vehicleId: form.vehicleId,
        status: form.status,
        excludeBookingId: editingId || undefined,
      },
      db.bookings,
      db.drivers,
      db.vehicles
    );
  }, [form.travelDate, form.driverId, form.vehicleId, form.status, editingId, db]);

  const handleSaveBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId) {
      setFormError('Please select a customer.');
      return;
    }
    if (!form.pickupAddress.trim() || !form.dropAddress.trim()) {
      setFormError('Pickup and drop addresses are required.');
      return;
    }
    if (form.bookingAmount < 0 || form.advancePayment < 0) {
      setFormError('Amounts cannot be negative.');
      return;
    }
    if (!editingId && form.advancePayment > form.bookingAmount) {
      setFormError('Advance payment cannot exceed total booking amount.');
      return;
    }
    if (liveConflict.hasConflict) {
      setFormError(
        liveConflict.driverConflict ||
          liveConflict.vehicleConflict ||
          'Scheduling conflict detected.'
      );
      return;
    }

    const finalStatus: BookingStatus =
      form.driverId && form.vehicleId && form.status === 'Confirmed'
        ? 'Driver Assigned'
        : form.status;

    const payload: Booking = {
      ...form,
      status: finalStatus,
      updatedAt: getTodayISO(),
    };

    if (editingId) {
      onUpdateBooking(payload);
      if (selectedBooking?.id === payload.id) {
        setSelectedBooking(payload);
      }
    } else {
      onAddBooking(payload);
      setSelectedBooking(payload);
    }
    setFormOpen(false);
  };

  const addStop = () => {
    const trimmed = stopInput.trim();
    if (!trimmed) return;
    setForm((prev) => ({ ...prev, stops: [...prev.stops, trimmed] }));
    setStopInput('');
  };

  const removeStop = (index: number) => {
    setForm((prev) => ({
      ...prev,
      stops: prev.stops.filter((_, i) => i !== index),
    }));
  };

  const query = (localSearch || globalSearch).trim().toLowerCase();

  const filteredBookings = useMemo(() => {
    return db.bookings
      .filter((b) => {
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        if (dateFilter && b.travelDate !== dateFilter) return false;
        if (!query) return true;

        const cust = db.customers.find((c) => c.id === b.customerId);
        const drv = db.drivers.find((d) => d.id === b.driverId);
        const veh = db.vehicles.find((v) => v.id === b.vehicleId);
        const hay = [
          b.id,
          b.pickupAddress,
          b.dropAddress,
          b.tripType,
          b.status,
          cust?.fullName,
          cust?.mobileNumber,
          drv?.name,
          veh?.name,
          veh?.registrationNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(query);
      })
      .sort((a, b) => b.travelDate.localeCompare(a.travelDate));
  }, [db, statusFilter, dateFilter, query]);

  const currentPaidForForm = editingId
    ? getBookingPaidAmount(form, paymentsMap)
    : form.advancePayment;
  const currentRemainingForForm = Math.max(0, form.bookingAmount - currentPaidForForm);

  return (
    <div className="space-y-5">
      {/* Filter & Action Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search ID, customer, route, cab..."
                className="w-full h-10 pl-10 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by travel date"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {dateFilter ? (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="h-10 px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
              >
                Clear Date
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>New Booking</span>
          </button>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...STATUS_OPTIONS] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Main Layout: Table/Cards + Detail Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {filteredBookings.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No bookings match your current filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  setStatusFilter('All');
                  setDateFilter('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Reset Filters
              </button>
            </div>
          ) : isMobileMode ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredBookings.map((b) => {
                const cust = db.customers.find((c) => c.id === b.customerId);
                const drv = db.drivers.find((d) => d.id === b.driverId);
                const veh = db.vehicles.find((v) => v.id === b.vehicleId);
                const rem = getBookingRemainingAmount(b, paymentsMap);
                const isAssigned = Boolean(b.driverId || b.vehicleId);

                return (
                  <div
                    key={b.id}
                    className={`p-4 space-y-3 ${
                      selectedBooking?.id === b.id
                        ? 'bg-blue-50/50 dark:bg-blue-950/20'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedBooking(b)}
                        className="text-left min-w-0"
                      >
                        <div className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400">
                          {b.id}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {cust?.fullName || 'Unknown Customer'}
                        </div>
                      </button>
                      <BookingStatusLabel status={b.status} />
                    </div>

                    <div
                      onClick={() => setSelectedBooking(b)}
                      className="text-xs text-slate-600 dark:text-slate-300 space-y-1 cursor-pointer"
                    >
                      <div>
                        {formatDate(b.travelDate, db.settings.dateFormat)} ·{' '}
                        {formatTime12h(b.pickupTime)} · {b.tripType}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate">
                        {b.pickupAddress} → {b.dropAddress}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span>
                          {drv ? drv.name : 'No driver'} ·{' '}
                          {veh ? veh.registrationNumber : 'No vehicle'}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(b.bookingAmount)}
                        </span>
                      </div>
                      {rem > 0 ? (
                        <div className="text-amber-700 dark:text-amber-400 font-mono font-medium">
                          Remaining: {formatINR(rem)}
                        </div>
                      ) : null}
                    </div>

                    {isAssigned ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onShareWhatsApp('to-driver', b)}
                          className="min-h-[42px] px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Customer to Driver</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareWhatsApp('to-customer', b)}
                          className="min-h-[42px] px-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Driver to Customer</span>
                        </button>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => openEditModal(b)}
                        className="min-h-[38px] px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(b)}
                        className="min-h-[38px] px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        Duplicate
                      </button>
                      {db.settings.permissions.canDeleteBookings ? (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(b)}
                          className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-red-600 bg-red-50 dark:bg-red-950/40"
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Booking ID</th>
                    <th className="py-3 px-4">Travel</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Driver & Cab</th>
                    <th className="py-3 px-4 text-right">Fare / Due</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredBookings.map((b) => {
                    const cust = db.customers.find((c) => c.id === b.customerId);
                    const drv = db.drivers.find((d) => d.id === b.driverId);
                    const veh = db.vehicles.find((v) => v.id === b.vehicleId);
                    const rem = getBookingRemainingAmount(b, paymentsMap);
                    const isSelected = selectedBooking?.id === b.id;

                    return (
                      <tr
                        key={b.id}
                        onClick={() => setSelectedBooking(b)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {b.id}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {formatDate(b.travelDate, db.settings.dateFormat)}
                          </div>
                          <div className="text-slate-400">{formatTime12h(b.pickupTime)}</div>
                        </td>
                        <td className="py-3 px-4 max-w-[180px]">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {cust?.fullName || 'N/A'}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {b.pickupAddress} → {b.dropAddress}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {drv ? drv.name : 'Unassigned'}
                          </div>
                          <div className="text-slate-500 font-mono">
                            {veh ? veh.registrationNumber : 'No cab'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatINR(b.bookingAmount)}
                          </div>
                          <div
                            className={`text-xs ${
                              rem > 0
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {rem > 0 ? `Due ${formatINR(rem)}` : 'Settled'}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <BookingStatusLabel status={b.status} />
                        </td>
                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            {(b.driverId || b.vehicleId) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onShareWhatsApp(
                                    b.driverId ? 'to-driver' : 'to-customer',
                                    b
                                  )
                                }
                                title="WhatsApp Dispatch (Driver / Customer)"
                                className="p-2 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => openEditModal(b)}
                              title="Edit Booking"
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(b)}
                              title="Duplicate Booking"
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            {db.settings.permissions.canDeleteBookings ? (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(b)}
                                title="Delete Booking"
                                className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Booking Detail & WhatsApp Dispatch Panel */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          {selectedBooking ? (
            (() => {
              const liveBooking =
                db.bookings.find((x) => x.id === selectedBooking.id) || selectedBooking;
              const cust = db.customers.find((c) => c.id === liveBooking.customerId);
              const drv = db.drivers.find((d) => d.id === liveBooking.driverId);
              const veh = db.vehicles.find((v) => v.id === liveBooking.vehicleId);
              const paid = getBookingPaidAmount(liveBooking, paymentsMap);
              const rem = getBookingRemainingAmount(liveBooking, paymentsMap);
              const isAssigned = Boolean(liveBooking.driverId || liveBooking.vehicleId);
              const bookingTxns = db.transactions.filter(
                (t) => t.bookingId === liveBooking.id
              );

              return (
                <>
                  {/* Top Header + Vehicle Thumbnail */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="min-w-0">
                      <BookingStatusLabel status={liveBooking.status} />
                      <h3 className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                        {liveBooking.id}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(liveBooking.travelDate, db.settings.dateFormat)} ·{' '}
                        {formatTime12h(liveBooking.pickupTime)}
                      </p>
                    </div>
                    {veh ? (
                      <div className="w-28 shrink-0">
                        <VehicleVisual
                          imageUrl={veh.imageUrl}
                          category={veh.category}
                          name={veh.name}
                          className="w-28 h-16"
                        />
                      </div>
                    ) : null}
                  </div>

                  {/* 2-Column Icon Detail Grid matching reference Booking Details screen */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                      <div className="text-[11px] text-slate-400">Customer</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                        {cust?.fullName || 'N/A'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        {cust?.mobileNumber}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                      <div className="text-[11px] text-slate-400">Driver</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                        {drv ? drv.name : 'Unassigned'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        {drv ? drv.mobileNumber : 'Select driver'}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                      <div className="text-[11px] text-slate-400">Vehicle</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                        {veh ? veh.name : 'Unassigned'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        {veh ? veh.registrationNumber : '—'}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                      <div className="text-[11px] text-slate-400">Trip Type</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                        {liveBooking.tripType}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        {liveBooking.totalKm} km est.
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                      <div className="text-[11px] text-slate-400">Pickup Address</div>
                      <div className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 line-clamp-2">
                        {liveBooking.pickupAddress}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                      <div className="text-[11px] text-slate-400">Drop Address</div>
                      <div className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 line-clamp-2">
                        {liveBooking.dropAddress}
                      </div>
                    </div>
                  </div>

                  {liveBooking.stops.length > 0 ? (
                    <div className="text-xs text-slate-600 dark:text-slate-300 px-1">
                      <span className="text-slate-400">Stops:</span>{' '}
                      {liveBooking.stops.join(' -> ')}
                    </div>
                  ) : null}

                  {/* Total / Paid / Remaining Bar */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 p-3 border border-blue-100 dark:border-blue-900/50 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-500">Total Amount</div>
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {formatINR(liveBooking.bookingAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Paid</div>
                      <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {formatINR(paid)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Remaining</div>
                      <div className="font-mono font-bold text-blue-700 dark:text-blue-400">
                        {formatINR(rem)}
                      </div>
                    </div>
                  </div>

                  {/* Two Prominent Green WhatsApp Buttons */}
                  {isAssigned ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onShareWhatsApp('to-driver', liveBooking)}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>Send Customer Details to Driver</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onShareWhatsApp('to-customer', liveBooking)}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>Send Driver Details to Customer</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-300">
                      Assign a driver or vehicle to enable WhatsApp dispatch buttons.
                    </div>
                  )}

                  {/* Quick Management Actions */}
                  <div className="grid grid-cols-2 gap-2">
                    {rem > 0 && liveBooking.status !== 'Cancelled' ? (
                      <button
                        type="button"
                        disabled={!db.settings.permissions.canManageAccounting}
                        onClick={() => onReceivePaymentForBooking(liveBooking)}
                        className="min-h-[40px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Receive Payment</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onPrintReceipt(liveBooking)}
                      className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Receipt / PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(liveBooking)}
                      className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Booking</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(liveBooking)}
                      className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Duplicate</span>
                    </button>
                  </div>

                  {liveBooking.notes ? (
                    <div className="text-xs text-slate-500 dark:text-slate-400 italic">
                      Note: {liveBooking.notes}
                    </div>
                  ) : null}

                  {/* Linked Payment History */}
                  {bookingTxns.length > 0 ? (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Transaction History ({bookingTxns.length})
                      </div>
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {bookingTxns.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                          >
                            <div>
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {t.category} · {t.paymentMethod}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {formatDate(t.date, db.settings.dateFormat)}
                              </div>
                            </div>
                            <span
                              className={`font-mono font-semibold ${
                                t.type === 'Income'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {t.type === 'Income' ? '+' : '-'}
                              {formatINR(t.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              );
            })()
          ) : (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Select any booking from the list to view full trip details, payment history, and WhatsApp dispatch actions.
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Booking Modal */}
      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingId ? `Edit Booking (${editingId})` : 'Create New Booking'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  Booking ID: {form.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBooking} className="p-5 overflow-y-auto space-y-4">
              {formError || liveConflict.hasConflict ? (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    {formError ||
                      liveConflict.driverConflict ||
                      liveConflict.vehicleConflict}
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Booking Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.bookingDate}
                    onChange={(e) => setForm({ ...form, bookingDate: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Travel Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.travelDate}
                    onChange={(e) => setForm({ ...form, travelDate: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Pickup Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={form.pickupTime}
                    onChange={(e) => setForm({ ...form, pickupTime: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Customer *
                  </label>
                  <select
                    required
                    value={form.customerId}
                    onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    <option value="">Select customer...</option>
                    {db.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.mobileNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Assign Vehicle
                  </label>
                  <select
                    value={form.vehicleId}
                    onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {db.vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} · {v.registrationNumber} ({v.availability})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Assign Driver
                  </label>
                  <select
                    value={form.driverId}
                    onChange={(e) => setForm({ ...form, driverId: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {db.drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.availabilityStatus})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Pickup Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.pickupAddress}
                    onChange={(e) => setForm({ ...form, pickupAddress: e.target.value })}
                    placeholder="e.g. Koregaon Park, Pune"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Drop Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.dropAddress}
                    onChange={(e) => setForm({ ...form, dropAddress: e.target.value })}
                    placeholder="e.g. Mumbai T2 Airport"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              {/* Multiple Stops */}
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Multiple Stops (Optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={stopInput}
                    onChange={(e) => setStopInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addStop();
                      }
                    }}
                    placeholder="Add en-route stop (e.g. Lonavala)"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <button
                    type="button"
                    onClick={addStop}
                    className="px-4 h-10 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Add Stop
                  </button>
                </div>
                {form.stops.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {form.stops.map((st, idx) => (
                      <div
                        key={`${st}-${idx}`}
                        className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
                      >
                        <span>
                          {idx + 1}. {st}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeStop(idx)}
                          className="text-slate-400 hover:text-red-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Trip Type
                  </label>
                  <select
                    value={form.tripType}
                    onChange={(e) =>
                      setForm({ ...form, tripType: e.target.value as TripType })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {TRIP_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Total Kilometres
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.totalKm}
                    onChange={(e) =>
                      setForm({ ...form, totalKm: Number(e.target.value) || 0 })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Booking Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as BookingStatus })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Booking Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.bookingAmount}
                    onChange={(e) =>
                      setForm({ ...form, bookingAmount: Number(e.target.value) || 0 })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {editingId ? 'Payments Received (₹)' : 'Advance Payment (₹)'}
                  </label>
                  {editingId ? (
                    <div className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-sm font-mono flex items-center text-emerald-700 dark:text-emerald-400">
                      {formatINR(currentPaidForForm)}
                    </div>
                  ) : (
                    <input
                      type="number"
                      min={0}
                      value={form.advancePayment}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          advancePayment: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Remaining Payment (Auto)
                  </label>
                  <div className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-blue-50/70 dark:bg-blue-950/30 text-sm font-mono font-bold flex items-center text-blue-700 dark:text-blue-400">
                    {formatINR(currentRemainingForForm)}
                  </div>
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
                  placeholder="Flight number, luggage notes, toll instructions..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={liveConflict.hasConflict}
                  className="min-h-[44px] px-5 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white"
                >
                  {editingId ? 'Save Changes' : 'Create Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete booking ${deleteTarget?.id}?`}
        description="This will remove the booking record and its linked payment/expense entries. This action cannot be undone."
        confirmLabel="Delete Booking"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteBooking(deleteTarget.id);
            if (selectedBooking?.id === deleteTarget.id) setSelectedBooking(null);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
