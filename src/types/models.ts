export type BookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Driver Assigned'
  | 'Ongoing'
  | 'Completed'
  | 'Cancelled';

export type TripType =
  | 'One Way'
  | 'Round Trip'
  | 'Local 8Hr/80Km'
  | 'Airport Transfer'
  | 'Outstation Multi-Day'
  | 'Corporate';

export type DriverAvailabilityStatus =
  | 'Available'
  | 'On Trip'
  | 'On Leave'
  | 'Inactive';

export type VehicleCategory =
  | 'Sedan'
  | 'SUV'
  | 'MPV'
  | 'Luxury'
  | 'Tempo Traveller';

export type FuelType = 'Diesel' | 'Petrol' | 'CNG' | 'Electric' | 'Hybrid';

export type VehicleAvailability =
  | 'Available'
  | 'Booked'
  | 'Maintenance'
  | 'Inactive';

export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Card' | 'Other';

export type IncomeCategory =
  | 'Booking Advance'
  | 'Remaining Payment'
  | 'Full Booking Payment'
  | 'Additional Income';

export type ExpenseCategory =
  | 'Driver Payment'
  | 'Fuel'
  | 'Maintenance'
  | 'Repair'
  | 'Toll'
  | 'Parking'
  | 'Insurance'
  | 'Other Expense';

export type TransactionType = 'Income' | 'Expense';

export interface Customer {
  id: string;
  fullName: string;
  mobileNumber: string;
  whatsappNumber: string;
  address: string;
  idProofDetails?: string;
  notes: string;
  createdAt: string;
}

export interface Driver {
  id: string;
  name: string;
  mobileNumber: string;
  whatsappNumber: string;
  address: string;
  drivingLicenceNumber: string;
  licenceExpiry: string;
  paymentMode: 'Salary' | 'Daily';
  rateAmount: number;
  joiningDate: string;
  availabilityStatus: DriverAvailabilityStatus;
  unavailableDates: string[];
  notes: string;
}

export interface Vehicle {
  id: string;
  name: string;
  registrationNumber: string;
  model: string;
  category: VehicleCategory;
  imageUrl: string;
  seatingCapacity: number;
  fuelType: FuelType;
  insuranceExpiry: string;
  fitnessExpiry: string;
  permitExpiry: string;
  availability: VehicleAvailability;
}

export interface Booking {
  id: string; // e.g. MGT-2026-0101
  bookingDate: string;
  travelDate: string;
  pickupTime: string;
  customerId: string;
  driverId: string;
  vehicleId: string;
  pickupAddress: string;
  dropAddress: string;
  stops: string[];
  tripType: TripType;
  totalKm: number;
  bookingAmount: number;
  advancePayment: number;
  status: BookingStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  date: string;
  type: TransactionType;
  category: IncomeCategory | ExpenseCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  bookingId?: string;
  driverId?: string;
  vehicleId?: string;
  referenceNo?: string;
  notes: string;
  createdAt: string;
}

export type DateFormatOption = 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY';
export type PlatformViewMode = 'auto' | 'windows' | 'android';
export type UserRole = 'Owner / Admin' | 'Dispatcher' | 'Accountant';

export interface RolePermissions {
  canDeleteBookings: boolean;
  canManageAccounting: boolean;
  canExportReports: boolean;
  canManageStaff: boolean;
}

export interface GoogleBackupSettings {
  autoBackupEnabled: boolean;
  backupFrequency: 'Daily' | 'Weekly' | 'Manual';
  lastBackupAt: string | null;
  lastBackupStatus: 'Never' | 'Simulated' | 'Synced' | 'Error';
  lastBackupFileName: string | null;
  connectedEmail: string | null;
  driveFolderName: string;
}

export interface AppSettings {
  businessName: string;
  businessLogo: string;
  businessAddress: string;
  phoneNumber: string;
  currency: string;
  dateFormat: DateFormatOption;
  gstNumber: string;
  gstRate: number;
  showGstOnReceipt: boolean;
  receiptHeaderNote: string;
  receiptFooterNote: string;
  theme: 'light' | 'dark';
  platformView: PlatformViewMode;
  userRole: UserRole;
  permissions: RolePermissions;
  googleBackup: GoogleBackupSettings;
}

export interface AppDatabase {
  customers: Customer[];
  drivers: Driver[];
  vehicles: Vehicle[];
  bookings: Booking[];
  transactions: Transaction[];
  settings: AppSettings;
  dismissedNotificationIds: string[];
}

export type AppSection =
  | 'dashboard'
  | 'agent'
  | 'bookings'
  | 'customers'
  | 'drivers'
  | 'vehicles'
  | 'money'
  | 'reports'
  | 'google'
  | 'notifications'
  | 'settings';

export interface AppNotification {
  id: string;
  category:
    | 'Upcoming Booking'
    | 'Pending Payment'
    | 'Driver Assignment'
    | 'Vehicle Expiry'
    | 'Insurance Renewal'
    | 'Maintenance'
    | 'Backup Status';
  severity: 'info' | 'warning' | 'urgent';
  title: string;
  description: string;
  targetSection: AppSection;
  targetId?: string;
  dateLabel: string;
}
