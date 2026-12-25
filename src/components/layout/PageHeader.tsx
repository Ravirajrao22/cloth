import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  backLink?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  actions,
  backLink,
}) => {
  return (
    <div className="mb-6 no-print">
      {backLink && <div className="mb-2.5">{backLink}</div>}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold text-[#221F1D] tracking-[-0.02em] leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-[15px] text-[#6F6862]">{subtitle}</p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
        )}
      </div>
    </div>
  );
};
