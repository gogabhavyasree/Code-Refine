import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Mail,
  RotateCcw,
} from 'lucide-react';
import { requestPasswordReset } from '../services/authApi';
import { validateEmail } from '../utils/validation';
import { FormField, PrimaryButton, StatusBanner } from './AuthFormPrimitives';

export default function ForgotPasswordForm({ onNavigate }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetResult, setResetResult] = useState(null);
  const [shakeKey, setShakeKey] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    const emailError = validateEmail(email);
    setError(emailError);
    setTouched(true);

    if (emailError) {
      setShakeKey((k) => k + 1);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await requestPasswordReset({ email: email.trim() });
      setResetResult(result);
    } catch (err) {
      setSubmitError(
        err.message || 'Unable to send reset instructions right now.'
      );
      setShakeKey((k) => k + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (resetResult) {
    return (
      <div className="animate-view-enter space-y-5 py-2">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#087A55]/30 bg-[#087A55]/10 text-[#087A55]">
          <CheckCircle2 className="h-6 w-6" />
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-[#173C30]">
            Check Your Inbox
          </h2>
          <p className="text-sm leading-relaxed text-[#668276]">
            We&apos;ve initiated a password reset for{' '}
            <span className="font-semibold text-[#173C30]">{email.trim()}</span>.
          </p>
        </div>

        <StatusBanner type="success" message={resetResult.message} />

        <div className="space-y-3 pt-1">
          <PrimaryButton
            type="button"
            icon={ArrowRight}
            onClick={() => onNavigate('login')}
          >
            Back to Sign In
          </PrimaryButton>

          <button
            type="button"
            onClick={() => setResetResult(null)}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] px-4 py-2.5 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try a different email address
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      key={shakeKey}
      className={shakeKey > 0 && (error || submitError) ? 'animate-shake' : ''}
    >
      <button
        type="button"
        onClick={() => onNavigate('login')}
        className="mb-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#668276] transition-colors hover:text-[#173C30]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Sign In
      </button>

      <div className="mb-6 space-y-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C8E4D3] bg-[#DCEFE5] px-2.5 py-0.5 text-[11px] font-medium text-[#173C30]">
          <KeyRound className="h-3.5 w-3.5 text-[#087A55]" />
          <span>Account Recovery</span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-[#173C30] sm:text-[26px]">
          Forgot Password?
        </h2>
        <p className="text-sm leading-relaxed text-[#668276]">
          Enter the email associated with your CodeRefine account and we&apos;ll
          send you a secure reset link.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <StatusBanner type="error" message={submitError} />

        <FormField
          id="forgot-email"
          label="Email Address"
          type="email"
          icon={Mail}
          value={email}
          placeholder="you@company.com"
          autoComplete="email"
          error={error}
          onChange={(e) => {
            const val = e.target.value;
            setEmail(val);
            setSubmitError('');
            if (touched) setError(validateEmail(val));
          }}
          onBlur={() => {
            setTouched(true);
            setError(validateEmail(email));
          }}
        />

        <div className="pt-2">
          <PrimaryButton
            loading={isSubmitting}
            loadingText="Sending Reset Link..."
            icon={ArrowRight}
          >
            Send Reset Link
          </PrimaryButton>
        </div>
      </form>

      <div className="mt-6 border-t border-[#C8E4D3] pt-5 text-center text-xs text-[#668276]">
        Remembered your password?{' '}
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="cursor-pointer font-semibold text-[#173C30] underline decoration-[#087A55] underline-offset-4 transition-colors hover:text-[#065E43]"
        >
          Sign In
        </button>
      </div>
    </div>
  );
}
