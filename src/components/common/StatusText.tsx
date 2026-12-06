import React from 'react';
import {
  CheckCircle2,
  Clock,
  Navigation,
  UserCheck,
  XCircle,
  AlertCircle,
  Wrench,
} from 'lucide-react';
import {
  BookingStatus,
  DriverAvailabilityStatus,
  VehicleAvailability,
} from '../../types/models';

export const BookingStatusLabel: React.FC<{ status: BookingStatus }> = ({ status }) => {
  const config: Record<
    BookingStatus,
    { color: string; icon: React.ReactNode }
  > = {
    Pending: {
      color: 'text-amber-700 dark:text-amber-400',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    Confirmed: {
      color: 'text-blue-700 dark:text-blue-400',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    'Driver Assigned': {
      color: 'text-indigo-700 dark:text-indigo-400',
      icon: <UserCheck className="w-3.5 h-3.5 shrink-0" />,
    },
    Ongoing: {
      color: 'text-sky-700 dark:text-sky-400',
      icon: <Navigation className="w-3.5 h-3.5 shrink-0" />,
    },
    Completed: {
      color: 'text-emerald-700 dark:text-emerald-400',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    Cancelled: {
      color: 'text-red-600 dark:text-red-400',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
  };

  const c = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${c.color}`}>
      {c.icon}
      <span>{status}</span>
    </span>
  );
};

export const DriverStatusLabel: React.FC<{ status: DriverAvailabilityStatus }> = ({
  status,
}) => {
  const config: Record<DriverAvailabilityStatus, { color: string; icon: React.ReactNode }> = {
    Available: {
      color: 'text-emerald-700 dark:text-emerald-400',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    'On Trip': {
      color: 'text-blue-700 dark:text-blue-400',
      icon: <Navigation className="w-3.5 h-3.5 shrink-0" />,
    },
    'On Leave': {
      color: 'text-amber-700 dark:text-amber-400',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    Inactive: {
      color: 'text-slate-500 dark:text-slate-400',
      icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
    },
  };

  const c = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${c.color}`}>
      {c.icon}
      <span>{status}</span>
    </span>
  );
};

export const VehicleStatusLabel: React.FC<{ status: VehicleAvailability }> = ({ status }) => {
  const config: Record<VehicleAvailability, { color: string; icon: React.ReactNode }> = {
    Available: {
      color: 'text-emerald-700 dark:text-emerald-400',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    Booked: {
      color: 'text-blue-700 dark:text-blue-400',
      icon: <Navigation className="w-3.5 h-3.5 shrink-0" />,
    },
    Maintenance: {
      color: 'text-amber-700 dark:text-amber-400',
      icon: <Wrench className="w-3.5 h-3.5 shrink-0" />,
    },
    Inactive: {
      color: 'text-slate-500 dark:text-slate-400',
      icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
    },
  };

  const c = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${c.color}`}>
      {c.icon}
      <span>{status}</span>
    </span>
  );
};
