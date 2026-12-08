import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';

export function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  icon: Icon,
  error,
  autoComplete,
  showPasswordToggle = false,
  isPasswordVisible = false,
  onTogglePassword,
  rightHint,
}) {
  const inputType = showPasswordToggle
    ? isPasswordVisible
      ? 'text'
      : 'password'
    : type;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="block text-xs font-medium tracking-wide text-[#173C30]"
        >
          {label}
        </label>
        {rightHint}
      </div>

      <div className="group relative">
        {Icon && (
          <Icon
            className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors duration-200 ${
              error
                ? 'text-[#DC2626]'
                : 'text-[#668276] group-focus-within:text-[#087A55]'
            }`}
          />
        )}

        <input
          id={id}
          type={inputType}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-xl border bg-[#EAF5EF] py-3 text-sm text-[#173C30] placeholder-[#668276]/65 transition-all duration-150 outline-none ${
            Icon ? 'pl-10' : 'pl-4'
          } ${showPasswordToggle ? 'pr-11' : 'pr-4'} ${
            error
              ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/15'
              : 'border-[#C8E4D3] hover:border-[#B8DDC8] focus:border-[#087A55] focus:bg-[#FFFFFF] focus:ring-2 focus:ring-[#087A55]/20'
          }`}
        />

        {showPasswordToggle && (
          <button
            type="button"
            onClick={onTogglePassword}
            aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#668276] transition-colors hover:bg-[#DCEFE5] hover:text-[#173C30] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55]"
          >
            {isPasswordVisible ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-center gap-1.5 text-xs text-[#DC2626]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function PrimaryButton({
  children,
  loading = false,
  loadingText = 'Processing...',
  icon: Icon,
  type = 'submit',
  onClick,
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading}
      className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#087A55] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-[#065E43] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55] focus-visible:ring-offset-2 focus-visible:ring-offset-[#EAF5EF] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{loadingText}</span>
        </>
      ) : (
        <>
          <span>{children}</span>
          {Icon && (
            <Icon className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          )}
        </>
      )}
    </button>
  );
}

export function StatusBanner({ type = 'error', message }) {
  if (!message) return null;

  const isError = type === 'error';
  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
        isError
          ? 'border-[#DC2626]/30 bg-[#DC2626]/8 text-[#991B1B]'
          : 'border-[#087A55]/30 bg-[#087A55]/10 text-[#173C30]'
      }`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#087A55]" />
      )}
      <span>{message}</span>
    </div>
  );
}
