import React from 'react';

interface FieldWrapperProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const FieldWrapper: React.FC<FieldWrapperProps> = ({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className = '',
}) => (
  <div className={className}>
    <label
      htmlFor={htmlFor}
      className="block text-sm font-medium text-[#221F1D] mb-1.5"
    >
      {label}
      {required && <span className="text-[#C01048] ml-0.5">*</span>}
    </label>
    {children}
    {error ? (
      <p className="mt-1 text-xs font-medium text-[#C01048]">{error}</p>
    ) : hint ? (
      <p className="mt-1 text-xs text-[#6F6862]">{hint}</p>
    ) : null}
  </div>
);

const controlBase =
  'w-full min-h-[42px] rounded-xl border border-[#E6DBD0] bg-white px-3.5 py-2 text-[15px] text-[#221F1D] placeholder:text-[#988F87] hover:border-[#D4C6B8] focus:border-[#A94F32] focus:outline-2 focus:outline-offset-0 focus:outline-[#A94F32]/15 disabled:bg-[#F4F0EB] disabled:text-[#6F6862] transition-colors';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, id, required, className = '', wrapperClassName = '', ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    const el = (
      <input
        ref={ref}
        id={inputId}
        required={required}
        className={`${controlBase} ${error ? 'border-[#C01048]' : ''} ${className}`}
        {...props}
      />
    );
    if (!label || !inputId) return el;
    return (
      <FieldWrapper
        label={label}
        htmlFor={inputId}
        hint={hint}
        error={error}
        required={required}
        className={wrapperClassName}
      >
        {el}
      </FieldWrapper>
    );
  }
);
Input.displayName = 'Input';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, hint, error, id, required, className = '', wrapperClassName = '', children, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    const el = (
      <select
        ref={ref}
        id={selectId}
        required={required}
        className={`${controlBase} ${error ? 'border-[#C01048]' : ''} ${className}`}
        {...props}
      >
        {children}
      </select>
    );
    if (!label || !selectId) return el;
    return (
      <FieldWrapper
        label={label}
        htmlFor={selectId}
        hint={hint}
        error={error}
        required={required}
        className={wrapperClassName}
      >
        {el}
      </FieldWrapper>
    );
  }
);
Select.displayName = 'Select';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, id, required, className = '', wrapperClassName = '', ...props }, ref) => {
    const textareaId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    const el = (
      <textarea
        ref={ref}
        id={textareaId}
        required={required}
        className={`${controlBase} min-h-[88px] ${error ? 'border-[#C01048]' : ''} ${className}`}
        {...props}
      />
    );
    if (!label || !textareaId) return el;
    return (
      <FieldWrapper
        label={label}
        htmlFor={textareaId}
        hint={hint}
        error={error}
        required={required}
        className={wrapperClassName}
      >
        {el}
      </FieldWrapper>
    );
  }
);
Textarea.displayName = 'Textarea';
