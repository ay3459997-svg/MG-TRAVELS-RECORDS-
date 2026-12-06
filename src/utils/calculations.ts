import {
  AppDatabase,
  AppNotification,
  Booking,
  Driver,
  Vehicle,
} from '../types/models';
import { addDaysISO, daysBetween, formatDate, formatINR, getTodayISO } from './formatters';

export function getBookingPaymentsMap(db: AppDatabase): Record<string, number> {
  const map: Record<string, number> = {};
  for (const txn of db.transactions) {
    if (txn.type === 'Income' && txn.bookingId) {
      map[txn.bookingId] = (map[txn.bookingId] || 0) + txn.amount;
    }
  }
  return map;
}

export function getBookingPaidAmount(booking: Booking, paymentsMap: Record<string, number>): number {
  return paymentsMap[booking.id] ?? booking.advancePayment ?? 0;
}

export function getBookingRemainingAmount(
  booking: Booking,
  paymentsMap: Record<string, number>
): number {
  if (booking.status === 'Cancelled') return 0;
  const paid = getBookingPaidAmount(booking, paymentsMap);
  return Math.max(0, booking.bookingAmount - paid);
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  driverConflict?: string;
  vehicleConflict?: string;
}

export function checkBookingConflicts(
  params: {
    travelDate: string;
    driverId: string;
    vehicleId: string;
    status: Booking['status'];
    excludeBookingId?: string;
  },
  bookings: Booking[],
  drivers: Driver[],
  vehicles: Vehicle[]
): ConflictCheckResult {
  const { travelDate, driverId, vehicleId, status, excludeBookingId } = params;
  if (status === 'Cancelled') {
    return { hasConflict: false };
  }

  let driverConflict: string | undefined;
  let vehicleConflict: string | undefined;

  if (driverId) {
    const drv = drivers.find((d) => d.id === driverId);
    if (drv) {
      if (drv.availabilityStatus === 'Inactive' || drv.availabilityStatus === 'On Leave') {
        driverConflict = `${drv.name} is currently marked "${drv.availabilityStatus}".`;
      } else if (drv.unavailableDates.includes(travelDate)) {
        driverConflict = `${drv.name} is marked unavailable on ${travelDate}.`;
      }
    }
    const existingDrvBooking = bookings.find(
      (b) =>
        b.id !== excludeBookingId &&
        b.travelDate === travelDate &&
        b.driverId === driverId &&
        b.status !== 'Cancelled' &&
        b.status !== 'Completed'
    );
    if (existingDrvBooking) {
      driverConflict = `Double-booking prevented: Driver is already assigned to ${existingDrvBooking.id} on ${travelDate}.`;
    }
  }

  if (vehicleId) {
    const veh = vehicles.find((v) => v.id === vehicleId);
    if (veh && (veh.availability === 'Maintenance' || veh.availability === 'Inactive')) {
      vehicleConflict = `${veh.name} (${veh.registrationNumber}) is currently in "${veh.availability}" status.`;
    }
    const existingVehBooking = bookings.find(
      (b) =>
        b.id !== excludeBookingId &&
        b.travelDate === travelDate &&
        b.vehicleId === vehicleId &&
        b.status !== 'Cancelled' &&
        b.status !== 'Completed'
    );
    if (existingVehBooking) {
      vehicleConflict = `Double-booking prevented: Vehicle is already booked under ${existingVehBooking.id} on ${travelDate}.`;
    }
  }

  return {
    hasConflict: Boolean(driverConflict || vehicleConflict),
    driverConflict,
    vehicleConflict,
  };
}

export interface DashboardMetrics {
  totalBookings: number;
  todaysBookings: number;
  upcomingBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalCustomers: number;
  totalDrivers: number;
  totalVehicles: number;
  totalEarnings: number;
  dailyIncome: number;
  monthlyIncome: number;
  pendingPayments: number;
  totalExpenses: number;
  netProfit: number;
}

export function computeDashboardMetrics(db: AppDatabase): DashboardMetrics {
  const today = getTodayISO();
  const currentMonthPrefix = today.slice(0, 7);
  const paymentsMap = getBookingPaymentsMap(db);

  const todaysBookings = db.bookings.filter(
    (b) => b.travelDate === today && b.status !== 'Cancelled'
  ).length;

  const upcomingBookings = db.bookings.filter(
    (b) =>
      b.travelDate > today &&
      (b.status === 'Pending' || b.status === 'Confirmed' || b.status === 'Driver Assigned')
  ).length;

  const completedBookings = db.bookings.filter((b) => b.status === 'Completed').length;
  const cancelledBookings = db.bookings.filter((b) => b.status === 'Cancelled').length;

  const totalEarnings = db.transactions
    .filter((t) => t.type === 'Income')
    .reduce((sum, t) => sum + t.amount, 0);

  const dailyIncome = db.transactions
    .filter((t) => t.type === 'Income' && t.date === today)
    .reduce((sum, t) => sum + t.amount, 0);

  const monthlyIncome = db.transactions
    .filter((t) => t.type === 'Income' && t.date.startsWith(currentMonthPrefix))
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenses = db.transactions
    .filter((t) => t.type === 'Expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const pendingPayments = db.bookings.reduce(
    (sum, b) => sum + getBookingRemainingAmount(b, paymentsMap),
    0
  );

  return {
    totalBookings: db.bookings.length,
    todaysBookings,
    upcomingBookings,
    completedBookings,
    cancelledBookings,
    totalCustomers: db.customers.length,
    totalDrivers: db.drivers.length,
    totalVehicles: db.vehicles.length,
    totalEarnings,
    dailyIncome,
    monthlyIncome,
    pendingPayments,
    totalExpenses,
    netProfit: totalEarnings - totalExpenses,
  };
}

export interface ChartPoint {
  label: string;
  income: number;
  expense: number;
  profit: number;
}

export function computeRecentCashflowSeries(db: AppDatabase): ChartPoint[] {
  const today = getTodayISO();
  const points: ChartPoint[] = [];
  const buckets = [
    { label: '15–11d ago', from: addDaysISO(today, -20), to: addDaysISO(today, -11) },
    { label: '10–6d ago', from: addDaysISO(today, -10), to: addDaysISO(today, -6) },
    { label: '5–3d ago', from: addDaysISO(today, -5), to: addDaysISO(today, -3) },
    { label: '2d ago', from: addDaysISO(today, -2), to: addDaysISO(today, -2) },
    { label: 'Yesterday', from: addDaysISO(today, -1), to: addDaysISO(today, -1) },
    { label: 'Today', from: today, to: today },
  ];

  for (const bucket of buckets) {
    let income = 0;
    let expense = 0;
    for (const t of db.transactions) {
      if (t.date >= bucket.from && t.date <= bucket.to) {
        if (t.type === 'Income') income += t.amount;
        else expense += t.amount;
      }
    }
    points.push({
      label: bucket.label,
      income,
      expense,
      profit: income - expense,
    });
  }
  return points;
}

export function computeMonthlyProfitSeries(db: AppDatabase): ChartPoint[] {
  const map: Record<string, { income: number; expense: number }> = {};
  for (const t of db.transactions) {
    const ym = t.date.slice(0, 7);
    if (!map[ym]) map[ym] = { income: 0, expense: 0 };
    if (t.type === 'Income') map[ym].income += t.amount;
    else map[ym].expense += t.amount;
  }

  const keys = Object.keys(map).sort();
  if (keys.length === 1) {
    // Provide clean previous baseline context if all dates fall in 1 month
    const onlyMonth = keys[0];
    const [y, m] = onlyMonth.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prev2Date = new Date(y, m - 3, 1);
    const fmt = (d: Date) =>
      d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    const currDate = new Date(y, m - 1, 1);
    return [
      { label: fmt(prev2Date), income: 0, expense: 0, profit: 0 },
      { label: fmt(prevDate), income: 0, expense: 0, profit: 0 },
      {
        label: fmt(currDate),
        income: map[onlyMonth].income,
        expense: map[onlyMonth].expense,
        profit: map[onlyMonth].income - map[onlyMonth].expense,
      },
    ];
  }

  return keys.map((ym) => {
    const [y, m] = ym.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
      month: 'short',
      year: '2-digit',
    });
    const income = map[ym].income;
    const expense = map[ym].expense;
    return { label, income, expense, profit: income - expense };
  });
}

export function computeNotifications(db: AppDatabase): AppNotification[] {
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const paymentsMap = getBookingPaymentsMap(db);
  const list: AppNotification[] = [];
  const df = db.settings.dateFormat;

  // 1. Upcoming bookings (today or tomorrow)
  for (const b of db.bookings) {
    if ((b.travelDate === today || b.travelDate === tomorrow) && b.status !== 'Cancelled' && b.status !== 'Completed') {
      const cust = db.customers.find((c) => c.id === b.customerId);
      list.push({
        id: `notif-upcoming-${b.id}`,
        category: 'Upcoming Booking',
        severity: b.travelDate === today ? 'urgent' : 'info',
        title: `${b.travelDate === today ? 'Today' : 'Tomorrow'}: ${b.id} (${cust?.fullName || 'Customer'})`,
        description: `${b.pickupAddress} -> ${b.dropAddress} at ${b.pickupTime}`,
        targetSection: 'bookings',
        targetId: b.id,
        dateLabel: formatDate(b.travelDate, df),
      });
    }

    // 2. Driver assignments needed
    if (!b.driverId && (b.status === 'Pending' || b.status === 'Confirmed')) {
      list.push({
        id: `notif-driver-${b.id}`,
        category: 'Driver Assignment',
        severity: 'warning',
        title: `Driver unassigned for ${b.id}`,
        description: `Travel on ${formatDate(b.travelDate, df)} requires a driver & cab assignment.`,
        targetSection: 'bookings',
        targetId: b.id,
        dateLabel: formatDate(b.travelDate, df),
      });
    }

    // 3. Pending payments
    const rem = getBookingRemainingAmount(b, paymentsMap);
    if (rem > 0 && b.status !== 'Cancelled') {
      const cust = db.customers.find((c) => c.id === b.customerId);
      list.push({
        id: `notif-pay-${b.id}`,
        category: 'Pending Payment',
        severity: b.status === 'Completed' ? 'urgent' : 'warning',
        title: `Balance ${formatINR(rem)} due — ${b.id}`,
        description: `${cust?.fullName || 'Customer'} (${b.status}) has unpaid balance.`,
        targetSection: 'money',
        targetId: b.id,
        dateLabel: formatDate(b.travelDate, df),
      });
    }
  }

  // 4. Vehicle expiry & maintenance
  for (const v of db.vehicles) {
    const insDays = daysBetween(today, v.insuranceExpiry);
    if (insDays <= 30) {
      list.push({
        id: `notif-ins-${v.id}`,
        category: 'Insurance Renewal',
        severity: insDays <= 14 ? 'urgent' : 'warning',
        title: `Insurance ${insDays < 0 ? 'Expired' : `due in ${insDays}d`}: ${v.registrationNumber}`,
        description: `${v.name} insurance expires on ${formatDate(v.insuranceExpiry, df)}.`,
        targetSection: 'vehicles',
        targetId: v.id,
        dateLabel: formatDate(v.insuranceExpiry, df),
      });
    }
    const fitDays = daysBetween(today, v.fitnessExpiry);
    if (fitDays <= 30) {
      list.push({
        id: `notif-fit-${v.id}`,
        category: 'Vehicle Expiry',
        severity: fitDays <= 14 ? 'urgent' : 'warning',
        title: `Fitness cert ${fitDays < 0 ? 'Expired' : `due in ${fitDays}d`}: ${v.registrationNumber}`,
        description: `${v.name} fitness certificate expires on ${formatDate(v.fitnessExpiry, df)}.`,
        targetSection: 'vehicles',
        targetId: v.id,
        dateLabel: formatDate(v.fitnessExpiry, df),
      });
    }
    const perDays = daysBetween(today, v.permitExpiry);
    if (perDays <= 30) {
      list.push({
        id: `notif-per-${v.id}`,
        category: 'Vehicle Expiry',
        severity: perDays <= 14 ? 'urgent' : 'warning',
        title: `Permit ${perDays < 0 ? 'Expired' : `due in ${perDays}d`}: ${v.registrationNumber}`,
        description: `${v.name} tourist permit expires on ${formatDate(v.permitExpiry, df)}.`,
        targetSection: 'vehicles',
        targetId: v.id,
        dateLabel: formatDate(v.permitExpiry, df),
      });
    }
    if (v.availability === 'Maintenance') {
      list.push({
        id: `notif-maint-${v.id}`,
        category: 'Maintenance',
        severity: 'warning',
        title: `${v.name} (${v.registrationNumber}) in Maintenance`,
        description: `Mark vehicle Available once workshop servicing is complete.`,
        targetSection: 'vehicles',
        targetId: v.id,
        dateLabel: 'Active',
      });
    }
  }

  // 5. Driver licence expiry
  for (const d of db.drivers) {
    const licDays = daysBetween(today, d.licenceExpiry);
    if (licDays <= 30) {
      list.push({
        id: `notif-lic-${d.id}`,
        category: 'Vehicle Expiry',
        severity: licDays <= 14 ? 'urgent' : 'warning',
        title: `DL Renewal ${licDays < 0 ? 'Expired' : `in ${licDays}d`}: ${d.name}`,
        description: `Driving Licence ${d.drivingLicenceNumber} expires on ${formatDate(d.licenceExpiry, df)}.`,
        targetSection: 'drivers',
        targetId: d.id,
        dateLabel: formatDate(d.licenceExpiry, df),
      });
    }
  }

  // 6. Backup status
  list.push({
    id: `notif-backup-${db.settings.googleBackup.lastBackupStatus}`,
    category: 'Backup Status',
    severity: db.settings.googleBackup.lastBackupStatus === 'Synced' ? 'info' : 'warning',
    title:
      db.settings.googleBackup.lastBackupStatus === 'Synced'
        ? 'Google Drive backup up to date'
        : 'Backup status: Demo / Local only',
    description: db.settings.googleBackup.connectedEmail
      ? `Connected as ${db.settings.googleBackup.connectedEmail}.`
      : 'Sign in with Google on the Backup screen to sync to Google Drive.',
    targetSection: 'google',
    dateLabel: db.settings.googleBackup.lastBackupStatus,
  });

  return list.filter((n) => !db.dismissedNotificationIds.includes(n.id));
}
