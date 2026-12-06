import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Mail, Printer } from 'lucide-react';
import { AppDatabase } from '../../types/models';
import {
  getBookingPaidAmount,
  getBookingPaymentsMap,
  getBookingRemainingAmount,
} from '../../utils/calculations';
import { exportToCSV, exportToExcel, printDocument } from '../../utils/exportUtils';
import { formatDate, formatINR, getTodayISO } from '../../utils/formatters';

interface ReportsViewProps {
  db: AppDatabase;
  onSendReportViaGmail: (subject: string, bodyText: string) => void;
}

type ReportType =
  | 'daily-bookings'
  | 'monthly-bookings'
  | 'yearly-bookings'
  | 'customer-wise'
  | 'driver-wise'
  | 'vehicle-wise'
  | 'income'
  | 'expenses'
  | 'profit-loss'
  | 'pending-payments';

const REPORT_TABS: Array<{ id: ReportType; label: string }> = [
  { id: 'daily-bookings', label: 'Daily Bookings' },
  { id: 'monthly-bookings', label: 'Monthly Bookings' },
  { id: 'yearly-bookings', label: 'Yearly Bookings' },
  { id: 'customer-wise', label: 'Customer-wise' },
  { id: 'driver-wise', label: 'Driver-wise' },
  { id: 'vehicle-wise', label: 'Vehicle-wise' },
  { id: 'income', label: 'Income' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'profit-loss', label: 'Profit & Loss' },
  { id: 'pending-payments', label: 'Pending Payments' },
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  db,
  onSendReportViaGmail,
}) => {
  const today = getTodayISO();
  const canExportReports = db.settings.permissions.canExportReports;
  const [reportType, setReportType] = useState<ReportType>('monthly-bookings');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const paymentsMap = useMemo(() => getBookingPaymentsMap(db), [db]);

  const inDateRange = (iso: string) => {
    if (fromDate && iso < fromDate) return false;
    if (toDate && iso > toDate) return false;
    return true;
  };

  const reportData = useMemo((): {
    title: string;
    headers: string[];
    rows: Array<Array<string | number>>;
    summary: string;
  } => {
    const bookings = db.bookings.filter((b) => inDateRange(b.travelDate));
    const txns = db.transactions.filter((t) => inDateRange(t.date));

    switch (reportType) {
      case 'daily-bookings': {
        const grouped: Record<string, { count: number; km: number; amount: number }> = {};
        for (const b of bookings) {
          if (!grouped[b.travelDate]) grouped[b.travelDate] = { count: 0, km: 0, amount: 0 };
          grouped[b.travelDate].count += 1;
          grouped[b.travelDate].km += b.totalKm;
          grouped[b.travelDate].amount += b.bookingAmount;
        }
        const rows = Object.keys(grouped)
          .sort()
          .reverse()
          .map((d) => [
            formatDate(d, db.settings.dateFormat),
            grouped[d].count,
            grouped[d].km,
            grouped[d].amount,
          ]);
        return {
          title: 'Daily Bookings Summary',
          headers: ['Travel Date', 'Bookings', 'Total Km', 'Booking Value (INR)'],
          rows,
          summary: `${bookings.length} bookings across ${rows.length} days`,
        };
      }

      case 'monthly-bookings': {
        const grouped: Record<string, { count: number; completed: number; amount: number }> = {};
        for (const b of bookings) {
          const ym = b.travelDate.slice(0, 7);
          if (!grouped[ym]) grouped[ym] = { count: 0, completed: 0, amount: 0 };
          grouped[ym].count += 1;
          if (b.status === 'Completed') grouped[ym].completed += 1;
          grouped[ym].amount += b.bookingAmount;
        }
        const rows = Object.keys(grouped)
          .sort()
          .reverse()
          .map((ym) => [ym, grouped[ym].count, grouped[ym].completed, grouped[ym].amount]);
        return {
          title: 'Monthly Bookings Report',
          headers: ['Month (YYYY-MM)', 'Total Bookings', 'Completed', 'Total Fare (INR)'],
          rows,
          summary: `Total booking value ${formatINR(
            bookings.reduce((s, b) => s + b.bookingAmount, 0)
          )}`,
        };
      }

      case 'yearly-bookings': {
        const grouped: Record<string, { count: number; km: number; amount: number }> = {};
        for (const b of bookings) {
          const yr = b.travelDate.slice(0, 4);
          if (!grouped[yr]) grouped[yr] = { count: 0, km: 0, amount: 0 };
          grouped[yr].count += 1;
          grouped[yr].km += b.totalKm;
          grouped[yr].amount += b.bookingAmount;
        }
        const rows = Object.keys(grouped)
          .sort()
          .reverse()
          .map((yr) => [yr, grouped[yr].count, grouped[yr].km, grouped[yr].amount]);
        return {
          title: 'Yearly Bookings Report',
          headers: ['Year', 'Bookings', 'Total Km', 'Booking Value (INR)'],
          rows,
          summary: `${bookings.length} bookings analyzed`,
        };
      }

      case 'customer-wise': {
        const rows = db.customers.map((c) => {
          const cBookings = bookings.filter((b) => b.customerId === c.id);
          const billed = cBookings.reduce((s, b) => s + b.bookingAmount, 0);
          const paid = cBookings.reduce(
            (s, b) => s + getBookingPaidAmount(b, paymentsMap),
            0
          );
          const pending = cBookings.reduce(
            (s, b) => s + getBookingRemainingAmount(b, paymentsMap),
            0
          );
          return [c.fullName, c.mobileNumber, cBookings.length, billed, paid, pending];
        });
        return {
          title: 'Customer-wise Bookings Report',
          headers: [
            'Customer Name',
            'Mobile',
            'Trips',
            'Total Billed (INR)',
            'Paid (INR)',
            'Pending (INR)',
          ],
          rows,
          summary: `${db.customers.length} customers in report`,
        };
      }

      case 'driver-wise': {
        const rows = db.drivers.map((d) => {
          const dBookings = bookings.filter((b) => b.driverId === d.id);
          const km = dBookings.reduce((s, b) => s + b.totalKm, 0);
          const fare = dBookings.reduce((s, b) => s + b.bookingAmount, 0);
          const payouts = txns
            .filter((t) => t.type === 'Expense' && t.driverId === d.id)
            .reduce((s, t) => s + t.amount, 0);
          return [d.name, d.mobileNumber, dBookings.length, km, fare, payouts];
        });
        return {
          title: 'Driver-wise Bookings & Payouts',
          headers: [
            'Driver Name',
            'Mobile',
            'Trips',
            'Total Km',
            'Trip Revenue (INR)',
            'Driver Paid (INR)',
          ],
          rows,
          summary: `${db.drivers.length} drivers tracked`,
        };
      }

      case 'vehicle-wise': {
        const rows = db.vehicles.map((v) => {
          const vBookings = bookings.filter((b) => b.vehicleId === v.id);
          const km = vBookings.reduce((s, b) => s + b.totalKm, 0);
          const rev = vBookings.reduce((s, b) => s + b.bookingAmount, 0);
          const exp = txns
            .filter((t) => t.type === 'Expense' && t.vehicleId === v.id)
            .reduce((s, t) => s + t.amount, 0);
          return [v.name, v.registrationNumber, vBookings.length, km, rev, exp];
        });
        return {
          title: 'Vehicle-wise Utilization & Expense Report',
          headers: [
            'Vehicle',
            'Reg No.',
            'Trips',
            'Total Km',
            'Revenue (INR)',
            'Expenses (INR)',
          ],
          rows,
          summary: `${db.vehicles.length} vehicles analyzed`,
        };
      }

      case 'income': {
        const inc = txns.filter((t) => t.type === 'Income');
        const rows = inc.map((t) => [
          formatDate(t.date, db.settings.dateFormat),
          t.id,
          t.category,
          t.paymentMethod,
          t.bookingId || '—',
          t.amount,
        ]);
        const sum = inc.reduce((s, t) => s + t.amount, 0);
        return {
          title: 'Income Transactions Report',
          headers: ['Date', 'Txn ID', 'Category', 'Method', 'Booking ID', 'Amount (INR)'],
          rows,
          summary: `Total Income: ${formatINR(sum)}`,
        };
      }

      case 'expenses': {
        const exp = txns.filter((t) => t.type === 'Expense');
        const rows = exp.map((t) => [
          formatDate(t.date, db.settings.dateFormat),
          t.id,
          t.category,
          t.paymentMethod,
          t.notes,
          t.amount,
        ]);
        const sum = exp.reduce((s, t) => s + t.amount, 0);
        return {
          title: 'Expense Transactions Report',
          headers: ['Date', 'Txn ID', 'Category', 'Method', 'Notes', 'Amount (INR)'],
          rows,
          summary: `Total Expenses: ${formatINR(sum)}`,
        };
      }

      case 'profit-loss': {
        const totalInc = txns
          .filter((t) => t.type === 'Income')
          .reduce((s, t) => s + t.amount, 0);
        const totalExp = txns
          .filter((t) => t.type === 'Expense')
          .reduce((s, t) => s + t.amount, 0);
        const catTotals: Record<string, { type: string; amount: number }> = {};
        for (const t of txns) {
          const key = `${t.type}:${t.category}`;
          if (!catTotals[key]) catTotals[key] = { type: t.type, amount: 0 };
          catTotals[key].amount += t.amount;
        }
        const rows: Array<Array<string | number>> = Object.entries(catTotals).map(
          ([k, v]) => [v.type, k.split(':')[1], v.amount]
        );
        rows.push(['Summary', 'Net Profit (Income - Expenses)', totalInc - totalExp]);
        return {
          title: 'Profit & Loss Statement',
          headers: ['Type', 'Ledger Head', 'Amount (INR)'],
          rows,
          summary: `Income ${formatINR(totalInc)} · Expenses ${formatINR(
            totalExp
          )} · Net Profit ${formatINR(totalInc - totalExp)}`,
        };
      }

      case 'pending-payments': {
        const rows = bookings
          .map((b) => {
            const cust = db.customers.find((c) => c.id === b.customerId);
            const paid = getBookingPaidAmount(b, paymentsMap);
            const rem = getBookingRemainingAmount(b, paymentsMap);
            return { b, cust, paid, rem };
          })
          .filter((x) => x.rem > 0 && x.b.status !== 'Cancelled')
          .map((x) => [
            x.b.id,
            formatDate(x.b.travelDate, db.settings.dateFormat),
            x.cust?.fullName || 'N/A',
            x.cust?.mobileNumber || 'N/A',
            x.b.bookingAmount,
            x.paid,
            x.rem,
          ]);
        const totalDue = rows.reduce((s, r) => s + Number(r[6]), 0);
        return {
          title: 'Pending Payments Report',
          headers: [
            'Booking ID',
            'Travel Date',
            'Customer',
            'Mobile',
            'Total Fare (INR)',
            'Paid (INR)',
            'Balance Due (INR)',
          ],
          rows,
          summary: `Total Receivable: ${formatINR(totalDue)}`,
        };
      }
    }
  }, [db, reportType, fromDate, toDate, paymentsMap]);

  const handleQuickPreset = (preset: 'today' | 'month' | 'year' | 'all') => {
    if (preset === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (preset === 'month') {
      setFromDate(`${today.slice(0, 7)}-01`);
      setToDate(today);
    } else if (preset === 'year') {
      setFromDate(`${today.slice(0, 4)}-01-01`);
      setToDate(today);
    } else {
      setFromDate('');
      setToDate('');
    }
  };

  const handleEmailReport = () => {
    const lines = [
      `${db.settings.businessName} — ${reportData.title}`,
      `Summary: ${reportData.summary}`,
      ``,
      reportData.headers.join(' | '),
      ...reportData.rows.slice(0, 25).map((r) => r.join(' | ')),
    ].join('\n');
    onSendReportViaGmail(`${db.settings.businessName}: ${reportData.title}`, lines);
  };

  return (
    <div className="space-y-5">
      {/* Report Type Selector */}
      <div className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setReportType(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                reportType === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <button
              type="button"
              onClick={() => handleQuickPreset('today')}
              className="h-9 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset('month')}
              className="h-9 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset('all')}
              className="h-9 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium"
            >
              All Time
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canExportReports}
              onClick={() => printDocument(`MG TRAVELS - ${reportData.title}`)}
              className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PDF / Print</span>
            </button>
            <button
              type="button"
              disabled={!canExportReports}
              onClick={() =>
                exportToExcel(
                  reportData.title,
                  reportData.headers,
                  reportData.rows,
                  `mg-travels-${reportType}-${today}.xls`
                )
              }
              className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              disabled={!canExportReports}
              onClick={() =>
                exportToCSV(
                  reportData.headers,
                  reportData.rows,
                  `mg-travels-${reportType}-${today}.csv`
                )
              }
              className="min-h-[38px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              disabled={!canExportReports}
              onClick={handleEmailReport}
              className="min-h-[38px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email Report</span>
            </button>
          </div>
        </div>
        {!canExportReports ? (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            CSV, Excel, PDF, and Email exports are disabled by current Staff Permissions in Settings.
          </div>
        ) : null}
      </div>

      {/* Profit Summary Banner matching Reports & Analytics Reference */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs text-slate-500">Period Income</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {formatINR(
              db.transactions
                .filter((t) => t.type === 'Income' && inDateRange(t.date))
                .reduce((s, t) => s + t.amount, 0)
            )}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs text-slate-500">Period Expenses</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {formatINR(
              db.transactions
                .filter((t) => t.type === 'Expense' && inDateRange(t.date))
                .reduce((s, t) => s + t.amount, 0)
            )}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Profit Summary</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatINR(
                db.transactions
                  .filter((t) => t.type === 'Income' && inDateRange(t.date))
                  .reduce((s, t) => s + t.amount, 0) -
                  db.transactions
                    .filter((t) => t.type === 'Expense' && inDateRange(t.date))
                    .reduce((s, t) => s + t.amount, 0)
              )}
            </div>
          </div>
          <div className="flex items-end gap-1 h-9">
            {[40, 62, 52, 78, 68, 92, 100].map((pct, i) => (
              <span
                key={i}
                style={{ height: `${pct}%` }}
                className="w-1.5 rounded-t bg-emerald-500"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Report Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {reportData.title}
            </h3>
            <p className="text-xs text-slate-500">{reportData.summary}</p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Generated {formatDate(today, db.settings.dateFormat)}
          </span>
        </div>

        <div className="overflow-x-auto">
          {reportData.rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No records available for the selected date filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {reportData.headers.map((h) => (
                    <th
                      key={h}
                      className={`py-3 px-4 whitespace-nowrap ${
                        h.includes('INR') || h === 'Trips' || h === 'Bookings' || h === 'Total Km'
                          ? 'text-right'
                          : ''
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {reportData.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    {row.map((cell, cIdx) => {
                      const header = reportData.headers[cIdx] || '';
                      const isCurrency = header.includes('INR');
                      const isNumeric =
                        typeof cell === 'number' || isCurrency;
                      return (
                        <td
                          key={cIdx}
                          className={`py-3 px-4 text-xs whitespace-nowrap ${
                            isNumeric
                              ? 'text-right font-mono tabular-nums font-medium'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {isCurrency && typeof cell === 'number'
                            ? formatINR(cell)
                            : cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
