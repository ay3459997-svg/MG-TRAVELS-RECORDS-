import React, { useEffect, useState } from 'react';
import { Car } from 'lucide-react';
import { VehicleCategory } from '../../types/models';

interface VehicleVisualProps {
  imageUrl: string;
  category: VehicleCategory;
  name: string;
  className?: string;
}

export const VehicleVisual: React.FC<VehicleVisualProps> = ({
  imageUrl,
  category,
  name,
  className = 'w-full h-32',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const isCustomPhoto =
    imageUrl && !imageUrl.startsWith('svg:') && !imgError;

  if (isCustomPhoto) {
    return (
      <div
        className={`${className} rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 relative`}
      >
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const accentColor =
    category === 'Luxury'
      ? '#1D4ED8'
      : category === 'MPV'
        ? '#0369A1'
        : category === 'Tempo Traveller'
          ? '#0F766E'
          : category === 'SUV'
            ? '#2563EB'
            : '#3B82F6';

  return (
    <div
      className={`${className} rounded-xl bg-gradient-to-br from-slate-50 to-blue-50/70 dark:from-slate-800/80 dark:to-slate-900 border border-slate-200/80 dark:border-slate-700/80 flex flex-col items-center justify-center p-3 relative overflow-hidden`}
    >
      {category === 'Tempo Traveller' ? (
        <svg viewBox="0 0 220 90" className="w-40 h-16" aria-label={name}>
          <rect x="24" y="20" width="166" height="48" rx="10" fill={accentColor} fillOpacity="0.14" stroke={accentColor} strokeWidth="2.5" />
          <path d="M164 20 H178 C186 20 194 34 196 46 V68 H24 V28" fill="none" stroke={accentColor} strokeWidth="2.5" />
          <rect x="34" y="27" width="26" height="16" rx="3" fill={accentColor} fillOpacity="0.25" />
          <rect x="66" y="27" width="26" height="16" rx="3" fill={accentColor} fillOpacity="0.25" />
          <rect x="98" y="27" width="26" height="16" rx="3" fill={accentColor} fillOpacity="0.25" />
          <rect x="130" y="27" width="24" height="16" rx="3" fill={accentColor} fillOpacity="0.25" />
          <path d="M160 27 H176 L186 43 H160 Z" fill={accentColor} fillOpacity="0.3" />
          <circle cx="58" cy="70" r="11" fill="#0F172A" />
          <circle cx="58" cy="70" r="5" fill="#CBD5E1" />
          <circle cx="162" cy="70" r="11" fill="#0F172A" />
          <circle cx="162" cy="70" r="5" fill="#CBD5E1" />
        </svg>
      ) : category === 'MPV' || category === 'SUV' || category === 'Luxury' ? (
        <svg viewBox="0 0 220 90" className="w-40 h-16" aria-label={name}>
          <path
            d="M22 62 L26 42 L56 38 L78 21 H142 L172 39 L198 44 L200 62 Z"
            fill={accentColor}
            fillOpacity="0.15"
            stroke={accentColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M82 26 H112 V39 H66 Z" fill={accentColor} fillOpacity="0.28" />
          <path d="M118 26 H140 L162 39 H118 Z" fill={accentColor} fillOpacity="0.28" />
          <circle cx="58" cy="64" r="11" fill="#0F172A" />
          <circle cx="58" cy="64" r="5" fill="#CBD5E1" />
          <circle cx="166" cy="64" r="11" fill="#0F172A" />
          <circle cx="166" cy="64" r="5" fill="#CBD5E1" />
        </svg>
      ) : (
        <svg viewBox="0 0 220 90" className="w-40 h-16" aria-label={name}>
          <path
            d="M20 62 L24 46 L56 41 L82 23 H136 L166 41 L198 46 L200 62 Z"
            fill={accentColor}
            fillOpacity="0.15"
            stroke={accentColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M84 28 H108 V41 H65 Z" fill={accentColor} fillOpacity="0.28" />
          <path d="M114 28 H134 L156 41 H114 Z" fill={accentColor} fillOpacity="0.28" />
          <circle cx="58" cy="64" r="10.5" fill="#0F172A" />
          <circle cx="58" cy="64" r="4.5" fill="#CBD5E1" />
          <circle cx="166" cy="64" r="10.5" fill="#0F172A" />
          <circle cx="166" cy="64" r="4.5" fill="#CBD5E1" />
        </svg>
      )}
      <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
        <Car className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
        <span>{category}</span>
      </div>
    </div>
  );
};
