import {
  AppDatabase,
  AppSection,
  Booking,
  BookingStatus,
  Customer,
  Driver,
  DriverAvailabilityStatus,
  ExpenseCategory,
  FuelType,
  IncomeCategory,
  PaymentMethod,
  Transaction,
  TripType,
  Vehicle,
  VehicleCategory,
} from '../types/models';
import {
  checkBookingConflicts,
  computeDashboardMetrics,
  computeNotifications,
  getBookingPaidAmount,
  getBookingPaymentsMap,
  getBookingRemainingAmount,
} from './calculations';
import { getTodayISO } from './formatters';

export interface AgentFunctionCall {
  id?: string;
  name: string;
  args?: Record<string, unknown>;
}

export interface AgentContentPart {
  text?: string;
  functionCall?: AgentFunctionCall;
  functionResponse?: {
    id?: string;
    name: string;
    response: Record<string, unknown>;
  };
  thoughtSignature?: string;
  [key: string]: unknown;
}

export interface AgentContent {
  role: 'user' | 'model';
  parts: AgentContentPart[];
}

export interface ExecutedAgentAction {
  id: string;
  toolName: string;
  status: 'success' | 'blocked';
  title: string;
  detail: string;
  targetSection?: AppSection;
  targetId?: string;
}

export interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  actions?: ExecutedAgentAction[];
  error?: boolean;
}

export interface AgentToolExecutors {
  generateNextBookingId: () => string;
  addBooking: (booking: Booking) => void;
  updateBooking: (booking: Booking) => void;
  addCustomer: (customer: Customer) => void;
  addDriver: (driver: Driver) => void;
  addVehicle: (vehicle: Vehicle) => void;
  addTransaction: (txn: Transaction) => void;
  onNavigate: (section: AppSection, bookingId?: string) => void;
  onOpenWhatsApp: (direction: 'to-driver' | 'to-customer', booking: Booking) => void;
}

const VALID_TRIP_TYPES: TripType[] = [
  'One Way',
  'Round Trip',
  'Local 8Hr/80Km',
  'Airport Transfer',
  'Outstation Multi-Day',
  'Corporate',
];

const VALID_BOOKING_STATUSES: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Driver Assigned',
  'Ongoing',
  'Completed',
  'Cancelled',
];

const VALID_DRIVER_STATUSES: DriverAvailabilityStatus[] = [
  'Available',
  'On Trip',
  'On Leave',
  'Inactive',
];

const VALID_VEHICLE_CATEGORIES: VehicleCategory[] = [
  'Sedan',
  'SUV',
  'MPV',
  'Luxury',
  'Tempo Traveller',
];

const VALID_FUEL_TYPES: FuelType[] = ['Diesel', 'Petrol', 'CNG', 'Electric', 'Hybrid'];

const VALID_PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Card',
  'Other',
];

const VALID_INCOME_CATEGORIES: IncomeCategory[] = [
  'Booking Advance',
  'Remaining Payment',
  'Full Booking Payment',
  'Additional Income',
];

const VALID_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Driver Payment',
  'Fuel',
  'Maintenance',
  'Repair',
  'Toll',
  'Parking',
  'Insurance',
  'Other Expense',
];

const VALID_SECTIONS: AppSection[] = [
  'dashboard',
  'agent',
  'bookings',
  'customers',
  'drivers',
  'vehicles',
  'money',
  'reports',
  'google',
  'notifications',
  'settings',
];

export function buildAgentContextSnapshot(db: AppDatabase) {
  const today = getTodayISO();
  const metrics = computeDashboardMetrics(db);
  const paymentsMap = getBookingPaymentsMap(db);
  const notifications = computeNotifications(db);

  return {
    today,
    business: {
      name: db.settings.businessName,
      currency: db.settings.currency,
      dateFormat: db.settings.dateFormat,
      role: db.settings.userRole,
    },
    metrics,
    customers: db.customers.map((c) => ({
      id: c.id,
      fullName: c.fullName,
      mobileNumber: c.mobileNumber,
      whatsappNumber: c.whatsappNumber,
      address: c.address,
      notes: c.notes,
    })),
    drivers: db.drivers.map((d) => ({
      id: d.id,
      name: d.name,
      mobileNumber: d.mobileNumber,
      availabilityStatus: d.availabilityStatus,
      paymentMode: d.paymentMode,
      rateAmount: d.rateAmount,
      licenceExpiry: d.licenceExpiry,
      unavailableDates: d.unavailableDates,
    })),
    vehicles: db.vehicles.map((v) => ({
      id: v.id,
      name: v.name,
      registrationNumber: v.registrationNumber,
      category: v.category,
      seatingCapacity: v.seatingCapacity,
      fuelType: v.fuelType,
      availability: v.availability,
      insuranceExpiry: v.insuranceExpiry,
      fitnessExpiry: v.fitnessExpiry,
      permitExpiry: v.permitExpiry,
    })),
    bookings: db.bookings.map((b) => ({
      id: b.id,
      travelDate: b.travelDate,
      pickupTime: b.pickupTime,
      customerId: b.customerId,
      driverId: b.driverId,
      vehicleId: b.vehicleId,
      pickupAddress: b.pickupAddress,
      dropAddress: b.dropAddress,
      stops: b.stops,
      tripType: b.tripType,
      totalKm: b.totalKm,
      bookingAmount: b.bookingAmount,
      paidAmount: getBookingPaidAmount(b, paymentsMap),
      remainingAmount: getBookingRemainingAmount(b, paymentsMap),
      status: b.status,
      notes: b.notes,
    })),
    recentTransactions: db.transactions.slice(0, 30).map((t) => ({
      id: t.id,
      date: t.date,
      type: t.type,
      category: t.category,
      amount: t.amount,
      paymentMethod: t.paymentMethod,
      bookingId: t.bookingId,
      driverId: t.driverId,
      vehicleId: t.vehicleId,
      notes: t.notes,
    })),
    activeAlerts: notifications.map((n) => ({
      category: n.category,
      severity: n.severity,
      title: n.title,
      description: n.description,
    })),
  };
}

let agentEntitySeq = 0;

function makeUniqueId(prefix: string): string {
  agentEntitySeq = (agentEntitySeq + 1) % 10000;
  return `${prefix}-${Date.now().toString().slice(-6)}-${String(agentEntitySeq).padStart(2, '0')}`;
}

function makeNextIdFromBookings(bookings: Booking[], fallbackNext: () => string): string {
  const year = new Date().getFullYear();
  let maxNum = 100;
  for (const b of bookings) {
    const match = b.id.match(/MGT-\d{4}-(\d+)/);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  const candidate = `MGT-${year}-${String(maxNum + 1).padStart(4, '0')}`;
  if (!bookings.some((b) => b.id === candidate)) {
    return candidate;
  }
  return fallbackNext();
}

function executeSingleTool(
  call: AgentFunctionCall,
  workingDb: AppDatabase,
  executors: AgentToolExecutors
): { response: Record<string, unknown>; action: ExecutedAgentAction } {
  const args = call.args || {};
  const today = getTodayISO();

  switch (call.name) {
    case 'create_booking': {
      const customerRef = String(args.customerId || '').trim();
      const customer =
        workingDb.customers.find((c) => c.id === customerRef) ||
        workingDb.customers.find(
          (c) => c.fullName.toLowerCase() === customerRef.toLowerCase()
        );

      if (!customer) {
        return {
          response: {
            ok: false,
            error: `Customer "${customerRef}" was not found. Use add_customer first to create the customer record.`,
          },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Booking Blocked',
            detail: `Customer "${customerRef}" not found`,
          },
        };
      }

      const driverRef = String(args.driverId || '').trim();
      const driver = driverRef
        ? workingDb.drivers.find((d) => d.id === driverRef) ||
          workingDb.drivers.find((d) => d.name.toLowerCase() === driverRef.toLowerCase())
        : undefined;

      const vehicleRef = String(args.vehicleId || '').trim();
      const vehicle = vehicleRef
        ? workingDb.vehicles.find((v) => v.id === vehicleRef) ||
          workingDb.vehicles.find(
            (v) =>
              v.registrationNumber.toLowerCase() === vehicleRef.toLowerCase() ||
              v.name.toLowerCase() === vehicleRef.toLowerCase()
          )
        : undefined;

      const travelDate = String(args.travelDate || today).trim();
      const rawTripType = String(args.tripType || 'One Way').trim();
      const tripType: TripType = VALID_TRIP_TYPES.includes(rawTripType as TripType)
        ? (rawTripType as TripType)
        : 'One Way';

      const defaultStatus: BookingStatus =
        driver && vehicle ? 'Driver Assigned' : 'Confirmed';
      const rawStatus = String(args.status || defaultStatus).trim();
      const status: BookingStatus = VALID_BOOKING_STATUSES.includes(
        rawStatus as BookingStatus
      )
        ? (rawStatus as BookingStatus)
        : defaultStatus;

      const conflict = checkBookingConflicts(
        {
          travelDate,
          driverId: driver?.id || '',
          vehicleId: vehicle?.id || '',
          status,
        },
        workingDb.bookings,
        workingDb.drivers,
        workingDb.vehicles
      );

      if (conflict.hasConflict) {
        const reason = [conflict.driverConflict, conflict.vehicleConflict]
          .filter(Boolean)
          .join(' ');
        return {
          response: { ok: false, error: reason },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Double-Booking Prevented',
            detail: reason,
          },
        };
      }

      const bookingAmount = Math.max(0, Number(args.bookingAmount) || 0);
      const advancePayment = Math.max(
        0,
        Math.min(bookingAmount, Number(args.advancePayment) || 0)
      );
      const stops = Array.isArray(args.stops)
        ? args.stops.map((s) => String(s).trim()).filter(Boolean)
        : [];

      const newBooking: Booking = {
        id: makeNextIdFromBookings(workingDb.bookings, executors.generateNextBookingId),
        bookingDate: today,
        travelDate,
        pickupTime: String(args.pickupTime || '09:00 AM').trim(),
        customerId: customer.id,
        driverId: driver?.id || '',
        vehicleId: vehicle?.id || '',
        pickupAddress: String(args.pickupAddress || '').trim(),
        dropAddress: String(args.dropAddress || '').trim(),
        stops,
        tripType,
        totalKm: Math.max(0, Number(args.totalKm) || 0),
        bookingAmount,
        advancePayment,
        status,
        notes: String(args.notes || '').trim(),
        createdAt: today,
        updatedAt: today,
      };

      workingDb.bookings = [newBooking, ...workingDb.bookings];
      if (advancePayment > 0) {
        workingDb.transactions = [
          {
            id: makeUniqueId('TXN'),
            date: today,
            type: 'Income',
            category: 'Booking Advance',
            amount: advancePayment,
            paymentMethod: 'UPI',
            bookingId: newBooking.id,
            referenceNo: `ADV-${newBooking.id}`,
            notes: `Advance recorded on booking ${newBooking.id}`,
            createdAt: today,
          },
          ...workingDb.transactions,
        ];
      }

      executors.addBooking(newBooking);

      return {
        response: {
          ok: true,
          bookingId: newBooking.id,
          customerName: customer.fullName,
          driverName: driver?.name || 'Unassigned',
          vehicleName: vehicle ? `${vehicle.name} (${vehicle.registrationNumber})` : 'Unassigned',
          travelDate: newBooking.travelDate,
          bookingAmount: newBooking.bookingAmount,
          advancePayment: newBooking.advancePayment,
          status: newBooking.status,
        },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'success',
          title: `Created Booking ${newBooking.id}`,
          detail: `${customer.fullName} • ${newBooking.pickupAddress} → ${newBooking.dropAddress}`,
          targetSection: 'bookings',
          targetId: newBooking.id,
        },
      };
    }

    case 'update_booking': {
      const bookingId = String(args.bookingId || '').trim();
      const existing = workingDb.bookings.find(
        (b) => b.id.toLowerCase() === bookingId.toLowerCase()
      );
      if (!existing) {
        return {
          response: { ok: false, error: `Booking "${bookingId}" not found.` },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Booking Not Found',
            detail: `Could not locate booking "${bookingId}"`,
          },
        };
      }

      let nextDriverId = existing.driverId;
      if (args.driverId !== undefined) {
        const driverRef = String(args.driverId || '').trim();
        if (!driverRef) {
          nextDriverId = '';
        } else {
          const matchedDriver =
            workingDb.drivers.find((d) => d.id.toLowerCase() === driverRef.toLowerCase()) ||
            workingDb.drivers.find((d) => d.name.toLowerCase() === driverRef.toLowerCase());
          if (!matchedDriver) {
            return {
              response: { ok: false, error: `Driver "${driverRef}" was not found.` },
              action: {
                id: makeUniqueId('ACT'),
                toolName: call.name,
                status: 'blocked',
                title: 'Driver Not Found',
                detail: `Could not locate driver "${driverRef}"`,
              },
            };
          }
          nextDriverId = matchedDriver.id;
        }
      }

      let nextVehicleId = existing.vehicleId;
      if (args.vehicleId !== undefined) {
        const vehicleRef = String(args.vehicleId || '').trim();
        if (!vehicleRef) {
          nextVehicleId = '';
        } else {
          const matchedVehicle =
            workingDb.vehicles.find((v) => v.id.toLowerCase() === vehicleRef.toLowerCase()) ||
            workingDb.vehicles.find(
              (v) =>
                v.registrationNumber.toLowerCase() === vehicleRef.toLowerCase() ||
                v.name.toLowerCase() === vehicleRef.toLowerCase()
            );
          if (!matchedVehicle) {
            return {
              response: { ok: false, error: `Vehicle "${vehicleRef}" was not found.` },
              action: {
                id: makeUniqueId('ACT'),
                toolName: call.name,
                status: 'blocked',
                title: 'Vehicle Not Found',
                detail: `Could not locate vehicle "${vehicleRef}"`,
              },
            };
          }
          nextVehicleId = matchedVehicle.id;
        }
      }

      const nextTravelDate =
        args.travelDate !== undefined && String(args.travelDate).trim()
          ? String(args.travelDate).trim()
          : existing.travelDate;
      const nextPickupTime =
        args.pickupTime !== undefined && String(args.pickupTime).trim()
          ? String(args.pickupTime).trim()
          : existing.pickupTime;
      const nextPickupAddress =
        args.pickupAddress !== undefined
          ? String(args.pickupAddress).trim()
          : existing.pickupAddress;
      const nextDropAddress =
        args.dropAddress !== undefined
          ? String(args.dropAddress).trim()
          : existing.dropAddress;
      const rawNextTripType =
        args.tripType !== undefined ? String(args.tripType).trim() : existing.tripType;
      const nextTripType: TripType = VALID_TRIP_TYPES.includes(rawNextTripType as TripType)
        ? (rawNextTripType as TripType)
        : existing.tripType;
      const nextTotalKm =
        args.totalKm !== undefined
          ? Math.max(0, Number(args.totalKm) || 0)
          : existing.totalKm;
      const nextBookingAmount =
        args.bookingAmount !== undefined
          ? Math.max(0, Number(args.bookingAmount) || 0)
          : existing.bookingAmount;

      const requestedStatus =
        args.status !== undefined ? String(args.status).trim() : existing.status;
      const nextStatus: BookingStatus = VALID_BOOKING_STATUSES.includes(
        requestedStatus as BookingStatus
      )
        ? (requestedStatus as BookingStatus)
        : existing.status;

      const conflict = checkBookingConflicts(
        {
          travelDate: nextTravelDate,
          driverId: nextDriverId,
          vehicleId: nextVehicleId,
          status: nextStatus,
          excludeBookingId: existing.id,
        },
        workingDb.bookings,
        workingDb.drivers,
        workingDb.vehicles
      );

      if (conflict.hasConflict) {
        const reason = [conflict.driverConflict, conflict.vehicleConflict]
          .filter(Boolean)
          .join(' ');
        return {
          response: { ok: false, error: reason },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Update Conflict',
            detail: reason,
          },
        };
      }

      const updated: Booking = {
        ...existing,
        travelDate: nextTravelDate,
        pickupTime: nextPickupTime,
        pickupAddress: nextPickupAddress,
        dropAddress: nextDropAddress,
        tripType: nextTripType,
        totalKm: nextTotalKm,
        bookingAmount: nextBookingAmount,
        driverId: nextDriverId,
        vehicleId: nextVehicleId,
        status: nextStatus,
        notes: args.notes !== undefined ? String(args.notes) : existing.notes,
        updatedAt: today,
      };

      workingDb.bookings = workingDb.bookings.map((b) =>
        b.id === existing.id ? updated : b
      );
      executors.updateBooking(updated);

      return {
        response: {
          ok: true,
          bookingId: updated.id,
          travelDate: updated.travelDate,
          status: updated.status,
          driverId: updated.driverId,
          vehicleId: updated.vehicleId,
          bookingAmount: updated.bookingAmount,
        },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'success',
          title: `Updated ${updated.id}`,
          detail: `Status: ${updated.status}`,
          targetSection: 'bookings',
          targetId: updated.id,
        },
      };
    }

    case 'add_customer': {
      const fullName = String(args.fullName || '').trim();
      const mobileNumber = String(args.mobileNumber || '').trim();
      if (!fullName || !mobileNumber) {
        return {
          response: { ok: false, error: 'fullName and mobileNumber are required.' },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Customer Missing Fields',
            detail: 'Name and mobile number are required.',
          },
        };
      }

      const newCustomer: Customer = {
        id: makeUniqueId('CUST'),
        fullName,
        mobileNumber,
        whatsappNumber: String(args.whatsappNumber || mobileNumber).trim(),
        address: String(args.address || '').trim(),
        idProofDetails: args.idProofDetails ? String(args.idProofDetails).trim() : undefined,
        notes: String(args.notes || '').trim(),
        createdAt: today,
      };

      workingDb.customers = [newCustomer, ...workingDb.customers];
      executors.addCustomer(newCustomer);

      return {
        response: {
          ok: true,
          customerId: newCustomer.id,
          fullName: newCustomer.fullName,
          mobileNumber: newCustomer.mobileNumber,
        },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'success',
          title: 'Added Customer',
          detail: `${newCustomer.fullName} (${newCustomer.mobileNumber})`,
          targetSection: 'customers',
        },
      };
    }

    case 'add_driver': {
      if (!workingDb.settings.permissions.canManageStaff) {
        return {
          response: {
            ok: false,
            error: `Role "${workingDb.settings.userRole}" does not have permission to add drivers.`,
          },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Permission Restricted',
            detail: 'Current role cannot manage drivers.',
          },
        };
      }

      const name = String(args.name || '').trim();
      const mobileNumber = String(args.mobileNumber || '').trim();
      const dl = String(args.drivingLicenceNumber || '').trim();
      if (!name || !mobileNumber || !dl) {
        return {
          response: {
            ok: false,
            error: 'name, mobileNumber, and drivingLicenceNumber are required.',
          },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Driver Missing Fields',
            detail: 'Name, mobile number, and driving licence are required.',
          },
        };
      }

      const rawStatus = String(args.availabilityStatus || 'Available').trim();
      const availabilityStatus: DriverAvailabilityStatus =
        VALID_DRIVER_STATUSES.includes(rawStatus as DriverAvailabilityStatus)
          ? (rawStatus as DriverAvailabilityStatus)
          : 'Available';

      const newDriver: Driver = {
        id: makeUniqueId('DRV'),
        name,
        mobileNumber,
        whatsappNumber: String(args.whatsappNumber || mobileNumber).trim(),
        address: String(args.address || '').trim(),
        drivingLicenceNumber: dl,
        licenceExpiry: String(args.licenceExpiry || '2028-12-31').trim(),
        paymentMode: args.paymentMode === 'Daily' ? 'Daily' : 'Salary',
        rateAmount: Math.max(0, Number(args.rateAmount) || 18000),
        joiningDate: today,
        availabilityStatus,
        unavailableDates: [],
        notes: String(args.notes || '').trim(),
      };

      workingDb.drivers = [newDriver, ...workingDb.drivers];
      executors.addDriver(newDriver);

      return {
        response: {
          ok: true,
          driverId: newDriver.id,
          name: newDriver.name,
          availabilityStatus: newDriver.availabilityStatus,
        },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'success',
          title: 'Added Driver',
          detail: `${newDriver.name} • DL ${newDriver.drivingLicenceNumber}`,
          targetSection: 'drivers',
        },
      };
    }

    case 'add_vehicle': {
      if (!workingDb.settings.permissions.canManageStaff) {
        return {
          response: {
            ok: false,
            error: `Role "${workingDb.settings.userRole}" does not have permission to add vehicles.`,
          },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Permission Restricted',
            detail: 'Current role cannot manage fleet vehicles.',
          },
        };
      }

      const name = String(args.name || '').trim();
      const registrationNumber = String(args.registrationNumber || '').trim().toUpperCase();
      if (!name || !registrationNumber) {
        return {
          response: {
            ok: false,
            error: 'Vehicle name and registrationNumber are required.',
          },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Vehicle Missing Fields',
            detail: 'Vehicle name and registration number are required.',
          },
        };
      }

      const rawCat = String(args.category || 'Sedan').trim();
      const category: VehicleCategory = VALID_VEHICLE_CATEGORIES.includes(
        rawCat as VehicleCategory
      )
        ? (rawCat as VehicleCategory)
        : 'Sedan';

      const rawFuel = String(args.fuelType || 'Diesel').trim();
      const fuelType: FuelType = VALID_FUEL_TYPES.includes(rawFuel as FuelType)
        ? (rawFuel as FuelType)
        : 'Diesel';

      const newVehicle: Vehicle = {
        id: makeUniqueId('VEH'),
        name,
        registrationNumber,
        model: String(args.model || 'Standard').trim(),
        category,
        imageUrl: '',
        seatingCapacity: Math.max(2, Number(args.seatingCapacity) || 4),
        fuelType,
        insuranceExpiry: String(args.insuranceExpiry || '2027-06-30').trim(),
        fitnessExpiry: String(args.fitnessExpiry || '2027-06-30').trim(),
        permitExpiry: String(args.permitExpiry || '2027-06-30').trim(),
        availability: 'Available',
      };

      workingDb.vehicles = [newVehicle, ...workingDb.vehicles];
      executors.addVehicle(newVehicle);

      return {
        response: {
          ok: true,
          vehicleId: newVehicle.id,
          name: newVehicle.name,
          registrationNumber: newVehicle.registrationNumber,
        },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'success',
          title: 'Added Vehicle',
          detail: `${newVehicle.name} (${newVehicle.registrationNumber})`,
          targetSection: 'vehicles',
        },
      };
    }

    case 'record_transaction': {
      if (!workingDb.settings.permissions.canManageAccounting) {
        return {
          response: {
            ok: false,
            error: `Role "${workingDb.settings.userRole}" does not have permission to record accounting transactions.`,
          },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Permission Restricted',
            detail: 'Current role cannot record payments or expenses.',
          },
        };
      }

      const type = args.type === 'Expense' ? 'Expense' : 'Income';
      const amount = Math.max(0, Number(args.amount) || 0);
      if (amount <= 0) {
        return {
          response: { ok: false, error: 'Transaction amount must be greater than 0.' },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'Invalid Amount',
            detail: 'Amount must be greater than zero.',
          },
        };
      }

      const rawCat = String(args.category || '').trim();
      const category =
        type === 'Income'
          ? VALID_INCOME_CATEGORIES.includes(rawCat as IncomeCategory)
            ? (rawCat as IncomeCategory)
            : 'Remaining Payment'
          : VALID_EXPENSE_CATEGORIES.includes(rawCat as ExpenseCategory)
            ? (rawCat as ExpenseCategory)
            : 'Other Expense';

      const rawMethod = String(args.paymentMethod || 'UPI').trim();
      const paymentMethod: PaymentMethod = VALID_PAYMENT_METHODS.includes(
        rawMethod as PaymentMethod
      )
        ? (rawMethod as PaymentMethod)
        : 'UPI';

      const txn: Transaction = {
        id: makeUniqueId('TXN'),
        date: String(args.date || today).trim(),
        type,
        category,
        amount,
        paymentMethod,
        bookingId: args.bookingId ? String(args.bookingId).trim() : undefined,
        driverId: args.driverId ? String(args.driverId).trim() : undefined,
        vehicleId: args.vehicleId ? String(args.vehicleId).trim() : undefined,
        notes: String(args.notes || `${category} recorded by AI Agent`).trim(),
        createdAt: today,
      };

      workingDb.transactions = [txn, ...workingDb.transactions];
      executors.addTransaction(txn);

      return {
        response: {
          ok: true,
          transactionId: txn.id,
          type: txn.type,
          category: txn.category,
          amount: txn.amount,
        },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'success',
          title: `${txn.type}: ${workingDb.settings.currency}${txn.amount.toLocaleString('en-IN')}`,
          detail: `${txn.category} • ${txn.paymentMethod}`,
          targetSection: 'money',
        },
      };
    }

    case 'navigate_app_section': {
      const rawSec = String(args.section || 'dashboard').trim() as AppSection;
      const section: AppSection = VALID_SECTIONS.includes(rawSec) ? rawSec : 'dashboard';
      const bookingId = args.bookingId ? String(args.bookingId).trim() : undefined;
      executors.onNavigate(section, bookingId);
      return {
        response: { ok: true, navigatedTo: section, bookingId: bookingId || null },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'success',
          title: `Opened ${section}`,
          detail: bookingId ? `Viewing ${bookingId}` : `Switched workspace to ${section}`,
          targetSection: section,
          targetId: bookingId,
        },
      };
    }

    case 'open_whatsapp_dispatch': {
      const bookingId = String(args.bookingId || '').trim();
      const booking = workingDb.bookings.find(
        (b) => b.id.toLowerCase() === bookingId.toLowerCase()
      );
      if (!booking) {
        return {
          response: { ok: false, error: `Booking "${bookingId}" not found.` },
          action: {
            id: makeUniqueId('ACT'),
            toolName: call.name,
            status: 'blocked',
            title: 'WhatsApp Dispatch Failed',
            detail: `Booking "${bookingId}" not found`,
          },
        };
      }

      const direction = args.direction === 'to-driver' ? 'to-driver' : 'to-customer';
      executors.onOpenWhatsApp(direction, booking);

      return {
        response: { ok: true, bookingId: booking.id, direction },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'success',
          title: `WhatsApp Dispatch (${booking.id})`,
          detail:
            direction === 'to-driver'
              ? 'Opened customer pickup message for driver'
              : 'Opened driver & cab details for customer',
        },
      };
    }

    default:
      return {
        response: { ok: false, error: `Unknown tool "${call.name}".` },
        action: {
          id: makeUniqueId('ACT'),
          toolName: call.name,
          status: 'blocked',
          title: 'Unknown Tool',
          detail: call.name,
        },
      };
  }
}

function getApiEndpoint(): string {
  const configuredBase = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_API_BASE_URL || ''
  ).replace(/\/+$/, '');
  return `${configuredBase}/api/agent/chat`;
}

async function callAgentEndpoint(
  contents: AgentContent[],
  contextSummary: ReturnType<typeof buildAgentContextSnapshot>
): Promise<{
  text: string;
  functionCalls: AgentFunctionCall[];
  modelContent: AgentContent | null;
}> {
  const endpoint = getApiEndpoint();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents, contextSummary }),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `AI Agent server endpoint (${endpoint}) is unavailable in this runtime (HTTP ${res.status}). Start the full-stack server ("npm run dev" or "npm start") with GEMINI_API_KEY configured.`
    );
  }

  const data = (await res.json()) as {
    error?: string;
    text?: string;
    functionCalls?: AgentFunctionCall[];
    modelContent?: AgentContent | null;
  };

  if (!res.ok) {
    throw new Error(data.error || `AI Agent request failed (HTTP ${res.status}).`);
  }

  return {
    text: data.text || '',
    functionCalls: Array.isArray(data.functionCalls) ? data.functionCalls : [],
    modelContent: data.modelContent || null,
  };
}

export async function runAgentConversationTurn(params: {
  history: AgentContent[];
  userText: string;
  db: AppDatabase;
  executors: AgentToolExecutors;
}): Promise<{
  assistantText: string;
  updatedHistory: AgentContent[];
  executedActions: ExecutedAgentAction[];
}> {
  const { history, userText, db, executors } = params;

  const workingDb: AppDatabase = {
    ...db,
    customers: [...db.customers],
    drivers: [...db.drivers],
    vehicles: [...db.vehicles],
    bookings: [...db.bookings],
    transactions: [...db.transactions],
  };

  let conversation: AgentContent[] = [
    ...history,
    { role: 'user', parts: [{ text: userText }] },
  ];

  const executedActions: ExecutedAgentAction[] = [];
  let finalText = '';

  const maxRounds = 5;
  for (let round = 0; round < maxRounds; round += 1) {
    const contextSummary = buildAgentContextSnapshot(workingDb);
    const result = await callAgentEndpoint(conversation, contextSummary);

    if (result.modelContent) {
      conversation = [...conversation, result.modelContent];
    }

    if (result.functionCalls.length === 0) {
      finalText = result.text.trim();
      break;
    }

    const functionResponseParts: AgentContentPart[] = result.functionCalls.map((fc) => {
      const outcome = executeSingleTool(fc, workingDb, executors);
      executedActions.push(outcome.action);
      return {
        functionResponse: {
          id: fc.id,
          name: fc.name,
          response: outcome.response,
        },
      };
    });

    conversation = [
      ...conversation,
      { role: 'user', parts: functionResponseParts },
    ];

    if (result.text.trim()) {
      finalText = result.text.trim();
    }
  }

  if (!finalText && executedActions.length > 0) {
    finalText = 'Completed the requested operations in MG TRAVELS.';
  }

  return {
    assistantText: finalText,
    updatedHistory: conversation,
    executedActions,
  };
}
