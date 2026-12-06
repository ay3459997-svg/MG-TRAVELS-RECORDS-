import React, { useId, useState } from 'react';
import { ChartPoint } from '../../utils/calculations';
import { formatINR } from '../../utils/formatters';

interface DualEarningsBarChartProps {
  title: string;
  data: ChartPoint[];
  mode: 'combined' | 'income' | 'expense' | 'profit';
  onModeChange: (m: 'combined' | 'income' | 'expense' | 'profit') => void;
}

export const DualEarningsBarChart: React.FC<DualEarningsBarChartProps> = ({
  title,
  data,
  mode,
  onModeChange,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const maxVal = Math.max(
    1000,
    ...data.flatMap((d) => [Math.abs(d.income), Math.abs(d.expense), Math.abs(d.profit)])
  );

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          {activeIdx !== null ? (
            <p className="text-xs font-mono text-blue-600 dark:text-blue-400 mt-0.5">
              {data[activeIdx].label}: Income {formatINR(data[activeIdx].income)} · Expense{' '}
              {formatINR(data[activeIdx].expense)}
            </p>
          ) : (
            <div className="flex items-center gap-3 mt-0.5 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                Expenses
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                Profit
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {(
            [
              { id: 'combined', label: 'All' },
              { id: 'income', label: 'Income' },
              { id: 'expense', label: 'Expense' },
              { id: 'profit', label: 'Profit' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onModeChange(t.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                mode === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-44 flex items-end gap-2 sm:gap-3 pt-3 border-b border-slate-100 dark:border-slate-800 pb-2">
        {data.map((pt, idx) => {
          const incPct = Math.max(6, Math.round((pt.income / maxVal) * 100));
          const expPct = Math.max(6, Math.round((pt.expense / maxVal) * 100));
          const profPct = Math.max(6, Math.round((Math.abs(pt.profit) / maxVal) * 100));
          const isActive = activeIdx === idx;

          return (
            <button
              key={pt.label}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onClick={() => setActiveIdx(isActive ? null : idx)}
              className="flex-1 h-full flex flex-col items-center justify-end focus:outline-none"
            >
              <div className="w-full flex-1 flex items-end justify-center gap-1 px-0.5">
                {(mode === 'combined' || mode === 'income') && (
                  <div
                    style={{ height: `${incPct}%` }}
                    className={`flex-1 max-w-[16px] rounded-t-md bg-[#2563EB] transition-opacity ${
                      activeIdx !== null && !isActive ? 'opacity-45' : 'opacity-100'
                    }`}
                  />
                )}
                {(mode === 'combined' || mode === 'expense') && (
                  <div
                    style={{ height: `${expPct}%` }}
                    className={`flex-1 max-w-[16px] rounded-t-md bg-[#F59E0B] transition-opacity ${
                      activeIdx !== null && !isActive ? 'opacity-45' : 'opacity-100'
                    }`}
                  />
                )}
                {mode === 'profit' && (
                  <div
                    style={{ height: `${profPct}%` }}
                    className={`flex-1 max-w-[24px] rounded-t-md ${
                      pt.profit < 0 ? 'bg-red-500' : 'bg-[#16A34A]'
                    } transition-opacity ${
                      activeIdx !== null && !isActive ? 'opacity-45' : 'opacity-100'
                    }`}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2">
        {data.map((pt) => (
          <div
            key={pt.label}
            className="flex-1 text-center text-[11px] text-slate-500 dark:text-slate-400 truncate"
          >
            {pt.label}
          </div>
        ))}
      </div>
    </div>
  );
};

interface AreaLineChartProps {
  title: string;
  headlineValue: string;
  data: ChartPoint[];
  metric: 'income' | 'expense' | 'profit';
}

export const AreaLineChart: React.FC<AreaLineChartProps> = ({
  title,
  headlineValue,
  data,
  metric,
}) => {
  const gradId = useId();
  const safeData = data.length > 0 ? data : [{ label: 'Now', income: 0, expense: 0, profit: 0 }];
  const vals = safeData.map((d) => Math.max(0, d[metric]));
  const maxVal = Math.max(1000, ...vals);
  const w = 320;
  const h = 110;
  const padX = 12;
  const padY = 14;

  const coords = safeData.map((d, i) => {
    const x =
      safeData.length === 1
        ? w / 2
        : padX + (i / (safeData.length - 1)) * (w - padX * 2);
    const y = h - padY - (Math.max(0, d[metric]) / maxVal) * (h - padY * 2);
    return { x, y, val: d[metric], label: d.label };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${h} L ${coords[0].x.toFixed(1)} ${h} Z`;

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {title}
        </h3>
        <span className="px-2.5 py-1 rounded-lg bg-[#0E3B8A] text-white text-xs font-mono font-bold tabular-nums">
          {headlineValue}
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28 overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="#2563EB"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x}
            cy={c.y}
            r="3.5"
            fill="#FFFFFF"
            stroke="#2563EB"
            strokeWidth="2"
          />
        ))}
      </svg>

      <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1 px-1">
        {safeData.map((d) => (
          <span key={d.label} className="truncate">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
};
