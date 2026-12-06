import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppDatabase, Booking, Customer } from '../../types/models';
import {
  getBookingPaidAmount,
  getBookingPaymentsMap,
  getBookingRemainingAmount,
} from '../../utils/calculations';
import {
  formatDate,
  formatINR,
  getTodayISO,
  sanitizePhoneForTel,
} from '../../utils/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { BookingStatusLabel } from '../common/StatusText';

interface CustomersViewProps {
  db: AppDatabase;
  globalSearch: string;
  openCreateTrigger?: number;
  onAddCustomer: (c: Customer) => void;
  onUpdateCustomer: (c: Customer) => void;
  onDeleteCustomer: (id: string) => void;
  onOpenBooking: (b: Booking) => void;
  onWhatsAppCustomer: (customer: Customer) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  db,
  globalSearch,
  openCreateTrigger,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onOpenBooking,
  onWhatsAppCustomer,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    db.customers[0] || null
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    mobileNumber: '',
    whatsappNumber: '',
    address: '',
    idProofDetails: '',
    notes: '',
  });

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0) {
      openCreateModal();
    }
  }, [openCreateTrigger]);

  const paymentsMap = useMemo(() => getBookingPaymentsMap(db), [db]);

  const customerSummaries = useMemo(() => {
    const map: Record<
      string,
      { bookings: Booking[]; totalPaid: number; pendingBalance: number }
    > = {};
    for (const c of db.customers) {
      map[c.id] = { bookings: [], totalPaid: 0, pendingBalance: 0 };
    }
    for (const b of db.bookings) {
      if (!map[b.customerId]) continue;
      map[b.customerId].bookings.push(b);
      map[b.customerId].totalPaid += getBookingPaidAmount(b, paymentsMap);
      map[b.customerId].pendingBalance += getBookingRemainingAmount(b, paymentsMap);
    }
    return map;
  }, [db.customers, db.bookings, paymentsMap]);

  const query = (search || globalSearch).trim().toLowerCase();
  const filteredCustomers = useMemo(() => {
    return db.customers.filter((c) => {
      if (!query) return true;
      return (
        c.fullName.toLowerCase().includes(query) ||
        c.mobileNumber.toLowerCase().includes(query) ||
        c.whatsappNumber.toLowerCase().includes(query)
      );
    });
  }, [db.customers, query]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      fullName: '',
      mobileNumber: '+91 ',
      whatsappNumber: '+91 ',
      address: '',
      idProofDetails: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingId(c.id);
    setForm({
      fullName: c.fullName,
      mobileNumber: c.mobileNumber,
      whatsappNumber: c.whatsappNumber,
      address: c.address,
      idProofDetails: c.idProofDetails || '',
      notes: c.notes,
    });
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.mobileNumber.trim()) return;
    if (editingId) {
      const existing = db.customers.find((c) => c.id === editingId);
      const updated: Customer = {
        id: editingId,
        createdAt: existing?.createdAt || getTodayISO(),
        fullName: form.fullName.trim(),
        mobileNumber: form.mobileNumber.trim(),
        whatsappNumber: (form.whatsappNumber || form.mobileNumber).trim(),
        address: form.address.trim(),
        idProofDetails: form.idProofDetails.trim(),
        notes: form.notes.trim(),
      };
      onUpdateCustomer(updated);
      setSelectedCustomer(updated);
    } else {
      const created: Customer = {
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: getTodayISO(),
        fullName: form.fullName.trim(),
        mobileNumber: form.mobileNumber.trim(),
        whatsappNumber: (form.whatsappNumber || form.mobileNumber).trim(),
        address: form.address.trim(),
        idProofDetails: form.idProofDetails.trim(),
        notes: form.notes.trim(),
      };
      onAddCustomer(created);
      setSelectedCustomer(created);
    }
    setFormOpen(false);
  };

  const activeCustomer =
    (selectedCustomer && db.customers.find((c) => c.id === selectedCustomer.id)) ||
    filteredCustomers[0] ||
    null;

  return (
    <div className="space-y-5">
      {/* Search & Add Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name or mobile number..."
            className="w-full h-10 pl-10 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Customer</span>
        </button>
      </div>

      {/* Directory + Customer History Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCustomers.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              No customers found matching &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredCustomers.map((c) => {
              const summary = customerSummaries[c.id] || {
                bookings: [],
                totalPaid: 0,
                pendingBalance: 0,
              };
              const isSelected = activeCustomer?.id === c.id;

              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCustomer(c)}
                  className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 shadow-xs cursor-pointer transition-colors space-y-3 ${
                    isSelected
                      ? 'border-blue-500 ring-1 ring-blue-500/20'
                      : 'border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-display font-bold text-sm flex items-center justify-center shrink-0">
                        {c.fullName
                          .split(' ')
                          .map((w) => w[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {c.fullName}
                        </h3>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {c.mobileNumber}
                        </p>
                        <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-0.5">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatINR(summary.totalPaid)}
                          </span>{' '}
                          · {summary.bookings.length} Bookings
                          {summary.pendingBalance > 0 ? (
                            <span className="text-amber-700 dark:text-amber-400">
                              {' '}
                              · Due {formatINR(summary.pendingBalance)}
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        href={`tel:${sanitizePhoneForTel(c.mobileNumber)}`}
                        title={`Call ${c.fullName}`}
                        className="w-10 h-10 rounded-full bg-[#1D63ED] hover:bg-blue-700 text-white flex items-center justify-center shadow-xs transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onWhatsAppCustomer(c)}
                        title={`WhatsApp ${c.fullName}`}
                        className="w-10 h-10 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white flex items-center justify-center shadow-xs transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {c.address || 'No address added'}
                    </span>
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                        aria-label={`Edit ${c.fullName}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(c)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        aria-label={`Delete ${c.fullName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Customer Booking History & Details */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          {activeCustomer ? (
            (() => {
              const summary = customerSummaries[activeCustomer.id] || {
                bookings: [],
                totalPaid: 0,
                pendingBalance: 0,
              };
              const sortedHistory = [...summary.bookings].sort((a, b) =>
                b.travelDate.localeCompare(a.travelDate)
              );

              return (
                <>
                  <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {activeCustomer.fullName}
                    </h3>
                    <div className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-1 space-y-0.5">
                      <div>Mobile: {activeCustomer.mobileNumber}</div>
                      <div>WhatsApp: {activeCustomer.whatsappNumber}</div>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div>
                      <span className="text-slate-500">Address:</span>{' '}
                      <span className="text-slate-800 dark:text-slate-200">
                        {activeCustomer.address || '—'}
                      </span>
                    </div>
                    {activeCustomer.idProofDetails ? (
                      <div>
                        <span className="text-slate-500">ID Proof:</span>{' '}
                        <span className="text-slate-800 dark:text-slate-200">
                          {activeCustomer.idProofDetails}
                        </span>
                      </div>
                    ) : null}
                    {activeCustomer.notes ? (
                      <div className="text-slate-500 dark:text-slate-400 italic">
                        {activeCustomer.notes}
                      </div>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200/80 dark:border-slate-700 text-xs">
                    <div>
                      <div className="text-slate-500">Total Payments</div>
                      <div className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                        {formatINR(summary.totalPaid)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Pending Balance</div>
                      <div className="text-base font-bold font-mono text-amber-700 dark:text-amber-400 mt-0.5">
                        {formatINR(summary.pendingBalance)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Booking History ({sortedHistory.length})
                    </div>
                    {sortedHistory.length === 0 ? (
                      <p className="text-xs text-slate-500">No bookings yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto">
                        {sortedHistory.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => onOpenBooking(b)}
                            className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 transition-colors space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                                {b.id}
                              </span>
                              <BookingStatusLabel status={b.status} />
                            </div>
                            <div className="text-xs text-slate-700 dark:text-slate-300 truncate">
                              {b.pickupAddress} → {b.dropAddress}
                            </div>
                            <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                              <span>{formatDate(b.travelDate, db.settings.dateFormat)}</span>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {formatINR(b.bookingAmount)}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              );
            })()
          ) : (
            <div className="py-10 text-center text-sm text-slate-500">
              Select a customer to view booking history and balances.
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Customer Modal (Strictly NO Customer ID or Email fields) */}
      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingId ? 'Edit Customer' : 'Add New Customer'}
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
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g. Rajesh Sharma"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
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
                    placeholder="+91 98XXXXXXXX"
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
                    placeholder="+91 98XXXXXXXX"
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
                  placeholder="House/Flat, Street, City"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  ID Proof Details (Optional)
                </label>
                <input
                  type="text"
                  value={form.idProofDetails}
                  onChange={(e) => setForm({ ...form, idProofDetails: e.target.value })}
                  placeholder="e.g. Aadhaar ending 4829 / PAN / Passport"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Vehicle preferences, corporate billing notes..."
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
                  {editingId ? 'Save Customer' : 'Add Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete customer ${deleteTarget?.fullName}?`}
        description="This removes the customer from the directory. Existing bookings will retain their trip amounts."
        confirmLabel="Delete Customer"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteCustomer(deleteTarget.id);
            if (selectedCustomer?.id === deleteTarget.id) setSelectedCustomer(null);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
