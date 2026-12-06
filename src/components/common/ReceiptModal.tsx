import React from 'react';
import { Printer, X } from 'lucide-react';
import { AppSettings, Booking, Customer, Driver, Vehicle } from '../../types/models';
import { formatDate, formatINR, formatTime12h } from '../../utils/formatters';
import { printDocument } from '../../utils/exportUtils';
import { BrandLogo } from './BrandLogo';

interface ReceiptModalProps {
  open: boolean;
  booking: Booking | null;
  customer?: Customer;
  driver?: Driver;
  vehicle?: Vehicle;
  paidAmount: number;
  remainingAmount: number;
  settings: AppSettings;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  open,
  booking,
  customer,
  driver,
  vehicle,
  paidAmount,
  remainingAmount,
  settings,
  onClose,
}) => {
  if (!open || !booking) return null;

  const gstDivisor = 1 + (settings.gstRate || 0) / 100;
  const baseFare = settings.showGstOnReceipt
    ? Math.round(booking.bookingAmount / gstDivisor)
    : booking.bookingAmount;
  const gstAmount = settings.showGstOnReceipt ? booking.bookingAmount - baseFare : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Booking Receipt — {booking.id}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => printDocument(`MG TRAVELS - ${booking.id}`)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
              aria-label="Close receipt"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 text-slate-900 dark:text-slate-100">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <BrandLogo
                src={settings.businessLogo}
                businessName={settings.businessName}
                size="lg"
              />
              <div>
                <h2 className="text-lg font-bold tracking-tight">{settings.businessName}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  {settings.businessAddress}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-mono">
                  {settings.phoneNumber}
                  {settings.showGstOnReceipt && settings.gstNumber
                    ? ` · GSTIN: ${settings.gstNumber}`
                    : ''}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">Receipt No.</div>
              <div className="text-sm font-bold font-mono tabular-nums">{booking.id}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Date: {formatDate(booking.bookingDate, settings.dateFormat)}
              </div>
            </div>
          </div>

          {settings.receiptHeaderNote ? (
            <p className="text-xs text-slate-600 dark:text-slate-400 italic">
              {settings.receiptHeaderNote}
            </p>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 border border-slate-200/70 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Customer Details
              </div>
              <div className="font-semibold mt-1">{customer?.fullName || 'N/A'}</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 font-mono mt-0.5">
                {customer?.mobileNumber || 'N/A'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {customer?.address || ''}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 border border-slate-200/70 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Trip & Fleet Allocation
              </div>
              <div className="font-semibold mt-1">
                {formatDate(booking.travelDate, settings.dateFormat)} ·{' '}
                {formatTime12h(booking.pickupTime)}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {vehicle ? `${vehicle.name} (${vehicle.registrationNumber})` : 'Vehicle Pending'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Driver: {driver ? `${driver.name} (${driver.mobileNumber})` : 'Pending'}
              </div>
            </div>
          </div>

          <div className="text-xs space-y-1.5 py-2 border-y border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Pickup:</span>{' '}
              <span className="font-medium">{booking.pickupAddress}</span>
            </div>
            {booking.stops.length > 0 ? (
              <div>
                <span className="text-slate-500 dark:text-slate-400">Stops:</span>{' '}
                <span>{booking.stops.join(' -> ')}</span>
              </div>
            ) : null}
            <div>
              <span className="text-slate-500 dark:text-slate-400">Drop:</span>{' '}
              <span className="font-medium">{booking.dropAddress}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Package:</span>{' '}
              <span>
                {booking.tripType} · {booking.totalKm} km
              </span>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            {settings.showGstOnReceipt ? (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Base Trip Fare</span>
                  <span className="font-mono tabular-nums">{formatINR(baseFare)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">
                    GST ({settings.gstRate}%)
                  </span>
                  <span className="font-mono tabular-nums">{formatINR(gstAmount)}</span>
                </div>
              </>
            ) : null}
            <div className="flex justify-between font-semibold text-base pt-2 border-t border-slate-200 dark:border-slate-800">
              <span>Total Booking Amount</span>
              <span className="font-mono tabular-nums">{formatINR(booking.bookingAmount)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
              <span>Total Payments Received</span>
              <span className="font-mono tabular-nums">{formatINR(paidAmount)}</span>
            </div>
            <div className="flex justify-between font-semibold text-blue-700 dark:text-blue-400">
              <span>Balance Remaining</span>
              <span className="font-mono tabular-nums">{formatINR(remainingAmount)}</span>
            </div>
          </div>

          {settings.receiptFooterNote ? (
            <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-200 dark:border-slate-800">
              {settings.receiptFooterNote}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
};
