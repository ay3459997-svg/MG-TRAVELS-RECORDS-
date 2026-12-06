import { useCallback, useEffect, useState } from 'react';
import { createSeedDatabase } from '../data/seedData';
import {
  AppDatabase,
  AppSettings,
  Booking,
  Customer,
  Driver,
  Transaction,
  Vehicle,
} from '../types/models';
import { getTodayISO } from '../utils/formatters';

const STORAGE_KEY = 'mg_travels_db_v1';

function loadInitialDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppDatabase>;
      const seed = createSeedDatabase();
      if (parsed && Array.isArray(parsed.bookings) && Array.isArray(parsed.customers)) {
        return {
          ...seed,
          ...parsed,
          settings: {
            ...seed.settings,
            ...(parsed.settings || {}),
            businessLogo:
              !parsed.settings?.businessLogo ||
              parsed.settings.businessLogo.includes('Screenshot_20261206_125948')
                ? '/assets/app-icon.png'
                : parsed.settings.businessLogo,
            permissions: {
              ...seed.settings.permissions,
              ...(parsed.settings?.permissions || {}),
            },
            googleBackup: {
              ...seed.settings.googleBackup,
              ...(parsed.settings?.googleBackup || {}),
            },
          },
          dismissedNotificationIds: parsed.dismissedNotificationIds || [],
        };
      }
    }
  } catch {
    // Fallback to fresh seed data
  }
  return createSeedDatabase();
}

export function useAppStore() {
  const [db, setDb] = useState<AppDatabase>(loadInitialDatabase);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [db]);

  // Sync dark mode class with documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (db.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [db.settings.theme]);

  const generateNextBookingId = useCallback((): string => {
    const year = new Date().getFullYear();
    let maxNum = 100;
    for (const b of db.bookings) {
      const match = b.id.match(/MGT-\d{4}-(\d+)/);
      if (match) {
        const num = Number(match[1]);
        if (num > maxNum) maxNum = num;
      }
    }
    return `MGT-${year}-${String(maxNum + 1).padStart(4, '0')}`;
  }, [db.bookings]);

  // Booking CRUD
  const addBooking = useCallback((booking: Booking) => {
    setDb((prev) => {
      const nextTransactions = [...prev.transactions];
      if (booking.advancePayment > 0) {
        const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
        nextTransactions.unshift({
          id: `TXN-${Date.now().toString().slice(-6)}-${suffix}`,
          date: booking.bookingDate || getTodayISO(),
          type: 'Income',
          category: 'Booking Advance',
          amount: booking.advancePayment,
          paymentMethod: 'UPI',
          bookingId: booking.id,
          referenceNo: `ADV-${booking.id}`,
          notes: `Advance recorded on booking ${booking.id}`,
          createdAt: getTodayISO(),
        });
      }
      return {
        ...prev,
        bookings: [booking, ...prev.bookings],
        transactions: nextTransactions,
      };
    });
  }, []);

  const updateBooking = useCallback((updated: Booking) => {
    setDb((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === updated.id ? updated : b)),
    }));
  }, []);

  const deleteBooking = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      bookings: prev.bookings.filter((b) => b.id !== id),
      transactions: prev.transactions.filter((t) => t.bookingId !== id),
    }));
  }, []);

  // Customer CRUD
  const addCustomer = useCallback((customer: Customer) => {
    setDb((prev) => ({
      ...prev,
      customers: [customer, ...prev.customers],
    }));
  }, []);

  const updateCustomer = useCallback((updated: Customer) => {
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === updated.id ? updated : c)),
    }));
  }, []);

  const deleteCustomer = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== id),
    }));
  }, []);

  // Driver CRUD
  const addDriver = useCallback((driver: Driver) => {
    setDb((prev) => ({
      ...prev,
      drivers: [driver, ...prev.drivers],
    }));
  }, []);

  const updateDriver = useCallback((updated: Driver) => {
    setDb((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) => (d.id === updated.id ? updated : d)),
    }));
  }, []);

  const deleteDriver = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      drivers: prev.drivers.filter((d) => d.id !== id),
    }));
  }, []);

  // Vehicle CRUD
  const addVehicle = useCallback((vehicle: Vehicle) => {
    setDb((prev) => ({
      ...prev,
      vehicles: [vehicle, ...prev.vehicles],
    }));
  }, []);

  const updateVehicle = useCallback((updated: Vehicle) => {
    setDb((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === updated.id ? updated : v)),
    }));
  }, []);

  const deleteVehicle = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      vehicles: prev.vehicles.filter((v) => v.id !== id),
    }));
  }, []);

  // Transactions CRUD
  const addTransaction = useCallback((txn: Transaction) => {
    setDb((prev) => ({
      ...prev,
      transactions: [txn, ...prev.transactions],
    }));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setDb((prev) => {
      const target = prev.transactions.find((t) => t.id === id);
      const remainingTransactions = prev.transactions.filter((t) => t.id !== id);
      let nextBookings = prev.bookings;

      if (target && target.type === 'Income' && target.bookingId) {
        const stillHasIncomeForBooking = remainingTransactions.some(
          (t) => t.type === 'Income' && t.bookingId === target.bookingId
        );
        if (!stillHasIncomeForBooking) {
          nextBookings = prev.bookings.map((b) =>
            b.id === target.bookingId ? { ...b, advancePayment: 0 } : b
          );
        }
      }

      return {
        ...prev,
        bookings: nextBookings,
        transactions: remainingTransactions,
      };
    });
  }, []);

  // Settings & Backup
  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
      },
    }));
  }, []);

  const updateGoogleBackupSettings = useCallback(
    (partial: Partial<AppSettings['googleBackup']>) => {
      setDb((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          googleBackup: {
            ...prev.settings.googleBackup,
            ...partial,
          },
        },
      }));
    },
    []
  );

  const dismissNotification = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      dismissedNotificationIds: prev.dismissedNotificationIds.includes(id)
        ? prev.dismissedNotificationIds
        : [...prev.dismissedNotificationIds, id],
    }));
  }, []);

  const restoreNotifications = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      dismissedNotificationIds: [],
    }));
  }, []);

  const restoreDatabase = useCallback((restored: AppDatabase) => {
    setDb(restored);
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createSeedDatabase();
    setDb(fresh);
  }, []);

  return {
    db,
    generateNextBookingId,
    addBooking,
    updateBooking,
    deleteBooking,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    addDriver,
    updateDriver,
    deleteDriver,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    addTransaction,
    deleteTransaction,
    updateSettings,
    updateGoogleBackupSettings,
    dismissNotification,
    restoreNotifications,
    restoreDatabase,
    resetDemoData,
  };
}
