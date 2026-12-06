import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  AppDatabase,
  Booking,
  FuelType,
  Vehicle,
  VehicleAvailability,
  VehicleCategory,
} from '../../types/models';
import {
  addDaysISO,
  daysBetween,
  formatDate,
  formatINR,
  getTodayISO,
} from '../../utils/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { BookingStatusLabel, VehicleStatusLabel } from '../common/StatusText';
import { VehicleVisual } from '../common/VehicleVisual';

interface VehiclesViewProps {
  db: AppDatabase;
  globalSearch: string;
  openCreateTrigger?: number;
  onAddVehicle: (v: Vehicle) => void;
  onUpdateVehicle: (v: Vehicle) => void;
  onDeleteVehicle: (id: string) => void;
  onAddVehicleExpense: (vehicle: Vehicle) => void;
  onOpenBooking: (b: Booking) => void;
}

const CATEGORIES: VehicleCategory[] = [
  'Sedan',
  'SUV',
  'MPV',
  'Luxury',
  'Tempo Traveller',
];
const FUEL_TYPES: FuelType[] = ['Diesel', 'Petrol', 'CNG', 'Electric', 'Hybrid'];
const AVAILABILITIES: VehicleAvailability[] = [
  'Available',
  'Booked',
  'Maintenance',
  'Inactive',
];

export const VehiclesView: React.FC<VehiclesViewProps> = ({
  db,
  globalSearch,
  openCreateTrigger,
  onAddVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onAddVehicleExpense,
  onOpenBooking,
}) => {
  const [search, setSearch] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(
    db.vehicles[0] || null
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);

  const canManageStaff = db.settings.permissions.canManageStaff;
  const canManageAccounting = db.settings.permissions.canManageAccounting;
  const today = getTodayISO();

  const [form, setForm] = useState<Omit<Vehicle, 'id'>>({
    name: '',
    registrationNumber: '',
    model: '',
    category: 'Sedan',
    imageUrl: 'svg:sedan',
    seatingCapacity: 4,
    fuelType: 'CNG',
    insuranceExpiry: addDaysISO(today, 180),
    fitnessExpiry: addDaysISO(today, 365),
    permitExpiry: addDaysISO(today, 365),
    availability: 'Available',
  });

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0) {
      openCreateModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateTrigger]);

  const query = (search || globalSearch).trim().toLowerCase();
  const filteredVehicles = useMemo(() => {
    return db.vehicles.filter((v) => {
      if (!query) return true;
      return (
        v.name.toLowerCase().includes(query) ||
        v.registrationNumber.toLowerCase().includes(query) ||
        v.model.toLowerCase().includes(query) ||
        v.category.toLowerCase().includes(query)
      );
    });
  }, [db.vehicles, query]);

  const openCreateModal = () => {
    if (!canManageStaff) return;
    setEditingId(null);
    setForm({
      name: '',
      registrationNumber: '',
      model: '',
      category: 'Sedan',
      imageUrl: 'svg:sedan',
      seatingCapacity: 4,
      fuelType: 'CNG',
      insuranceExpiry: addDaysISO(today, 180),
      fitnessExpiry: addDaysISO(today, 365),
      permitExpiry: addDaysISO(today, 365),
      availability: 'Available',
    });
    setFormOpen(true);
  };

  const openEditModal = (v: Vehicle) => {
    setEditingId(v.id);
    setForm({
      name: v.name,
      registrationNumber: v.registrationNumber,
      model: v.model,
      category: v.category,
      imageUrl: v.imageUrl,
      seatingCapacity: v.seatingCapacity,
      fuelType: v.fuelType,
      insuranceExpiry: v.insuranceExpiry,
      fitnessExpiry: v.fitnessExpiry,
      permitExpiry: v.permitExpiry,
      availability: v.availability,
    });
    setFormOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageStaff || !form.name.trim() || !form.registrationNumber.trim()) return;
    const finalImageUrl = form.imageUrl.startsWith('svg:')
      ? `svg:${form.category.toLowerCase().replace(' ', '')}`
      : form.imageUrl;

    if (editingId) {
      const updated: Vehicle = {
        ...form,
        imageUrl: finalImageUrl,
        id: editingId,
      };
      onUpdateVehicle(updated);
      setSelectedVehicle(updated);
    } else {
      const created: Vehicle = {
        ...form,
        imageUrl: finalImageUrl,
        id: `veh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      onAddVehicle(created);
      setSelectedVehicle(created);
    }
    setFormOpen(false);
  };

  const activeVehicle =
    (selectedVehicle && db.vehicles.find((v) => v.id === selectedVehicle.id)) ||
    filteredVehicles[0] ||
    null;

  const getExpiryBadge = (label: string, dateISO: string) => {
    const days = daysBetween(today, dateISO);
    const urgent = days <= 30;
    return (
      <div className="flex items-center justify-between text-xs py-1">
        <span className="text-slate-500">{label}</span>
        <span
          className={`font-mono ${
            days < 0
              ? 'text-red-600 dark:text-red-400 font-semibold'
              : urgent
                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                : 'text-slate-700 dark:text-slate-300'
          }`}
        >
          {formatDate(dateISO, db.settings.dateFormat)}
          {urgent ? ` (${days < 0 ? 'Expired' : `${days}d`})` : ''}
        </span>
      </div>
    );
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
            placeholder="Search vehicles by name, registration no, model..."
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
          <span>Add Vehicle</span>
        </button>
      </div>

      {!canManageStaff ? (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
          Fleet management is read-only for the current staff permissions in Settings.
        </div>
      ) : null}

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredVehicles.map((v) => {
            const minExpiryDays = Math.min(
              daysBetween(today, v.insuranceExpiry),
              daysBetween(today, v.fitnessExpiry),
              daysBetween(today, v.permitExpiry)
            );
            const vehExpenses = db.transactions
              .filter((t) => t.type === 'Expense' && t.vehicleId === v.id)
              .reduce((s, t) => s + t.amount, 0);
            const isSelected = activeVehicle?.id === v.id;

            return (
              <div
                key={v.id}
                onClick={() => setSelectedVehicle(v)}
                className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 shadow-xs cursor-pointer transition-colors space-y-3 ${
                  isSelected
                    ? 'border-blue-500 ring-1 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                }`}
              >
                <VehicleVisual
                  imageUrl={v.imageUrl}
                  category={v.category}
                  name={v.name}
                  className="w-full h-32"
                />

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                      {v.name}
                    </h3>
                    <div className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {v.registrationNumber}
                    </div>
                  </div>
                  <VehicleStatusLabel status={v.availability} />
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {v.model} · {v.seatingCapacity} Seats · {v.fuelType}
                </div>

                {minExpiryDays <= 30 ? (
                  <div
                    className={`flex items-center gap-1.5 text-xs font-medium ${
                      minExpiryDays < 0
                        ? 'text-red-600 dark:text-red-400 font-semibold'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {minExpiryDays < 0
                        ? `Document expired ${Math.abs(minExpiryDays)} day${Math.abs(minExpiryDays) === 1 ? '' : 's'} ago`
                        : minExpiryDays === 0
                          ? 'Document expires today'
                          : `Document renewal due in ${minExpiryDays} day${minExpiryDays === 1 ? '' : 's'}`}
                    </span>
                  </div>
                ) : null}

                <div
                  className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="font-mono text-slate-600 dark:text-slate-300">
                    Expenses: {formatINR(vehExpenses)}
                  </span>
                  {canManageStaff ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(v)}
                        className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                        aria-label={`Edit ${v.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(v)}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        aria-label={`Delete ${v.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* Vehicle Inspector */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-5">
          {activeVehicle ? (
            (() => {
              const vehBookings = db.bookings
                .filter((b) => b.vehicleId === activeVehicle.id)
                .sort((a, b) => b.travelDate.localeCompare(a.travelDate));
              const vehExpenses = db.transactions.filter(
                (t) => t.type === 'Expense' && t.vehicleId === activeVehicle.id
              );

              return (
                <>
                  <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {activeVehicle.name}
                        </h3>
                        <p className="text-xs font-mono text-blue-600 dark:text-blue-400">
                          {activeVehicle.registrationNumber} · {activeVehicle.model}
                        </p>
                      </div>
                      <VehicleStatusLabel status={activeVehicle.availability} />
                    </div>
                  </div>

                  {/* Quick Availability Switch */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Update Availability Status
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AVAILABILITIES.map((av) => (
                        <button
                          key={av}
                          type="button"
                          disabled={!canManageStaff}
                          onClick={() =>
                            onUpdateVehicle({ ...activeVehicle, availability: av })
                          }
                          className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                            activeVehicle.availability === av
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                          }`}
                        >
                          {av}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Document Expiry Reminders */}
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200/80 dark:border-slate-700 space-y-1">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Document & Renewal Reminders
                    </div>
                    {getExpiryBadge('Insurance Expiry', activeVehicle.insuranceExpiry)}
                    {getExpiryBadge('Fitness Certificate', activeVehicle.fitnessExpiry)}
                    {getExpiryBadge('Permit Expiry', activeVehicle.permitExpiry)}
                  </div>

                  {/* Maintenance & Fuel Expense Tracking */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Maintenance & Fuel Log ({vehExpenses.length})
                      </span>
                      <button
                        type="button"
                        disabled={!canManageAccounting}
                        onClick={() => onAddVehicleExpense(activeVehicle)}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        <span>Log Expense</span>
                      </button>
                    </div>
                    {vehExpenses.length === 0 ? (
                      <p className="text-xs text-slate-500">No expenses logged.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {vehExpenses.map((t) => (
                          <div
                            key={t.id}
                            className="flex justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
                          >
                            <div>
                              <div className="font-medium">{t.category}</div>
                              <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                                {formatDate(t.date, db.settings.dateFormat)} · {t.notes}
                              </div>
                            </div>
                            <span className="font-mono font-semibold text-red-600 dark:text-red-400">
                              {formatINR(t.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Vehicle Booking History */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Vehicle Booking History ({vehBookings.length})
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {vehBookings.map((b) => (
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
                            <div className="truncate text-slate-500">
                              {formatDate(b.travelDate, db.settings.dateFormat)} · {b.totalKm} km
                            </div>
                          </div>
                          <BookingStatusLabel status={b.status} />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              );
            })()
          ) : (
            <div className="py-10 text-center text-sm text-slate-500">
              Select a vehicle to inspect documents, maintenance, and trips.
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Vehicle Modal */}
      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingId ? 'Edit Vehicle' : 'Add New Vehicle'}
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
                    Vehicle Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Toyota Innova Crysta"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Registration Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.registrationNumber}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        registrationNumber: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="MH 12 TR 4812"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Model / Variant
                  </label>
                  <input
                    type="text"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="2024 GX 7-Seater"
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
                        category: e.target.value as VehicleCategory,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Availability
                  </label>
                  <select
                    value={form.availability}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        availability: e.target.value as VehicleAvailability,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {AVAILABILITIES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Seating Capacity
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={form.seatingCapacity}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        seatingCapacity: Number(e.target.value) || 4,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Fuel Type
                  </label>
                  <select
                    value={form.fuelType}
                    onChange={(e) =>
                      setForm({ ...form, fuelType: e.target.value as FuelType })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {FUEL_TYPES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Insurance Expiry
                  </label>
                  <input
                    type="date"
                    value={form.insuranceExpiry}
                    onChange={(e) =>
                      setForm({ ...form, insuranceExpiry: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Fitness Expiry
                  </label>
                  <input
                    type="date"
                    value={form.fitnessExpiry}
                    onChange={(e) =>
                      setForm({ ...form, fitnessExpiry: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Permit Expiry
                  </label>
                  <input
                    type="date"
                    value={form.permitExpiry}
                    onChange={(e) =>
                      setForm({ ...form, permitExpiry: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Vehicle Image (Upload Photo or use Category Illustration)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="min-h-[40px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  {!form.imageUrl.startsWith('svg:') ? (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          imageUrl: `svg:${form.category.toLowerCase().replace(' ', '')}`,
                        })
                      }
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Reset to Category Illustration
                    </button>
                  ) : null}
                </div>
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
                  {editingId ? 'Save Vehicle' : 'Add Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove ${deleteTarget?.name} (${deleteTarget?.registrationNumber})?`}
        description="This removes the vehicle from your active fleet directory."
        confirmLabel="Remove Vehicle"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteVehicle(deleteTarget.id);
            if (selectedVehicle?.id === deleteTarget.id) setSelectedVehicle(null);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
