import React, { useEffect, useState } from 'react';

interface BrandLogoProps {
  src: string;
  businessName: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
  xl: 'w-20 h-20',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  src,
  businessName,
  size = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const isPhoneScreenshot = src.includes('Screenshot_20261206_125948_62b9cee0.jpg');

  return (
    <div
      className={`${SIZE_CLASSES[size]} relative rounded-full overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center shadow-xs ${className}`}
    >
      {!failed && src ? (
        <img
          src={src}
          alt={`${businessName} logo`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={
            isPhoneScreenshot
              ? 'w-full h-full object-cover object-[50%_47.5%] scale-[1.52]'
              : 'w-full h-full object-cover'
          }
        />
      ) : (
        <span className="font-display font-bold text-blue-600 dark:text-blue-400 text-sm">
          {businessName.slice(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );
};
