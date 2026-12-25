import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'sage' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#A94F32] text-white border border-[#A94F32] hover:bg-[#8F4128] hover:border-[#8F4128] shadow-[0_2px_8px_rgba(169,79,50,0.22)] disabled:bg-[#C99A8A] disabled:border-[#C99A8A] disabled:shadow-none',
  secondary:
    'bg-white text-[#221F1D] border border-[#E6DBD0] hover:bg-[#F1E9DF]/70 hover:border-[#D9CCC0] disabled:text-[#A49C95]',
  sage:
    'bg-[#5F7A61] text-white border border-[#5F7A61] hover:bg-[#4E6650] hover:border-[#4E6650] disabled:bg-[#A4B3A5] disabled:border-[#A4B3A5]',
  danger:
    'bg-[#C01048] text-white border border-[#C01048] hover:bg-[#9E0D3B] hover:border-[#9E0D3B] disabled:bg-[#DF88A3] disabled:border-[#DF88A3]',
  ghost:
    'bg-transparent text-[#221F1D] border border-transparent hover:bg-[#F1E9DF]/75 disabled:text-[#A49C95]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3.5 py-1.5 text-sm',
  md: 'min-h-[42px] px-4.5 py-2 text-[15px]',
  lg: 'min-h-[48px] px-5.5 py-2.5 text-[15px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      fullWidth = false,
      className = '',
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-150 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap active:scale-[0.99] ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
