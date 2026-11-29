import { forwardRef, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, id, className = '', ...props }, ref) => {
    const inputId = id ?? props.name;
    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="text-label-lg text-on-surface">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`min-h-[44px] w-full rounded-[12px] border bg-surface-container-lowest px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary ${
            error ? 'border-error focus:ring-error' : 'border-outline-variant'
          } ${className}`}
          {...props}
        />
        {error && <p className="text-body-sm text-error">{error}</p>}
        {!error && helperText && <p className="text-body-sm text-on-surface-variant">{helperText}</p>}
      </div>
    );
  },
);

Input.displayName = 'Input';
