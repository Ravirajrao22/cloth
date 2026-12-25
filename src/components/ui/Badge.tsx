import React from 'react';

export type BadgeTone = 'green' | 'amber' | 'red' | 'neutral' | 'navy' | 'sand' | 'sage';

interface BadgeProps {
  tone: BadgeTone;
  label: string;
  className?: string;
}

const toneStyles: Record<BadgeTone, string> = {
  green: 'bg-[#EAF6EE] text-[#1F7A4D] border-[#BFE2CE]',
  amber: 'bg-[#FEF6E6] text-[#9E5E06] border-[#F2D69E]',
  red: 'bg-[#FDEBF0] text-[#C01048] border-[#F5BCCE]',
  neutral: 'bg-[#F4F0EB] text-[#6F6862] border-[#E6DBD0]',
  navy: 'bg-[#F7ECE7] text-[#A94F32] border-[#E8C8BC]',
  sand: 'bg-[#F1E9DF] text-[#5C534C] border-[#E4D7C7]',
  sage: 'bg-[#EEF3EE] text-[#4C644E] border-[#C9D7CA]',
};

const dotStyles: Record<BadgeTone, string> = {
  green: 'bg-[#1F7A4D]',
  amber: 'bg-[#9E5E06]',
  red: 'bg-[#C01048]',
  neutral: 'bg-[#6F6862]',
  navy: 'bg-[#A94F32]',
  sand: 'bg-[#8F7F6E]',
  sage: 'bg-[#5F7A61]',
};

export const Badge: React.FC<BadgeProps> = ({ tone, label, className = '' }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${toneStyles[tone]} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotStyles[tone]}`} aria-hidden="true" />
      {label}
    </span>
  );
};
