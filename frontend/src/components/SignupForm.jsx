import { useState } from 'react';
import { ArrowRight, Check, Lock, Mail, Sparkles, User } from 'lucide-react';
import { signupUser } from '../services/authApi';
import {
  getPasswordStrength,
  validateEmail,
  validateFullName,
  validateSignupPassword,
} from '../utils/validation';
import { FormField, PrimaryButton, StatusBanner } from './AuthFormPrimitives';

export default function SignupForm({ onNavigate, onAuthSuccess }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const strength = getPasswordStrength(password);

  const validateField = (field, value, overrides = {}) => {
    if (field === 'fullName') return validateFullName(value);
    if (field === 'email') return validateEmail(value);
    if (field === 'password') return validateSignupPassword(value);
    if (field === 'confirmPassword') {
      const targetPassword = overrides.password ?? password;
      if (!value) return 'Please confirm your password.';
      if (value !== targetPassword) return 'Passwords do not match.';
      return '';
    }
    if (field === 'acceptTerms') {
      return value ? '' : 'Please accept the Terms of Service to continue.';
    }
    return '';
  };

  const handleBlur = (field, value) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
  };

  const handleChange = (field, value, setter) => {
    setter(value);
    setSubmitError('');
    if (touched[field]) {
      setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
    }
    if (field === 'password' && touched.confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword: validateField('confirmPassword', confirmPassword, {
          password: value,
        }),
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    const nextErrors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      password: validateSignupPassword(password),
      confirmPassword: validateField('confirmPassword', confirmPassword),
      acceptTerms: validateField('acceptTerms', acceptTerms),
    };

    setErrors(nextErrors);
    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
      acceptTerms: true,
    });

    if (Object.values(nextErrors).some(Boolean)) {
      setShakeKey((k) => k + 1);
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await signupUser({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      onAuthSuccess(session, { isNewAccount: true });
    } catch (err) {
      setSubmitError(err.message || 'Could not create account. Please try again.');
      setShakeKey((k) => k + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      key={shakeKey}
      className={
        shakeKey > 0 && (Object.values(errors).some(Boolean) || submitError)
          ? 'animate-shake'
          : ''
      }
    >
      {/* Header */}
      <div className="mb-5 space-y-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C8E4D3] bg-[#DCEFE5] px-2.5 py-0.5 text-[11px] font-medium text-[#173C30]">
          <Sparkles className="h-3.5 w-3.5 text-[#087A55]" />
          <span>Start Free AI Code Reviews</span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-[#173C30] sm:text-[26px]">
          Create New Account
        </h2>
        <p className="text-sm text-[#668276]">
          Join CodeRefine to analyze, refactor, and ship cleaner code faster.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <StatusBanner type="error" message={submitError} />

        <FormField
          id="signup-name"
          label="Full Name"
          type="text"
          icon={User}
          value={fullName}
          placeholder="Ada Lovelace"
          autoComplete="name"
          error={errors.fullName}
          onChange={(e) => handleChange('fullName', e.target.value, setFullName)}
          onBlur={() => handleBlur('fullName', fullName)}
        />

        <FormField
          id="signup-email"
          label="Email Address"
          type="email"
          icon={Mail}
          value={email}
          placeholder="you@company.com"
          autoComplete="email"
          error={errors.email}
          onChange={(e) => handleChange('email', e.target.value, setEmail)}
          onBlur={() => handleBlur('email', email)}
        />

        <div className="space-y-2">
          <FormField
            id="signup-password"
            label="Password"
            icon={Lock}
            value={password}
            placeholder="Create a strong password"
            autoComplete="new-password"
            showPasswordToggle
            isPasswordVisible={showPassword}
            onTogglePassword={() => setShowPassword((prev) => !prev)}
            error={errors.password}
            onChange={(e) => handleChange('password', e.target.value, setPassword)}
            onBlur={() => handleBlur('password', password)}
            rightHint={
              password ? (
                <span className="text-[11px] font-medium text-[#668276]">
                  Strength: <span className="text-[#173C30] font-semibold">{strength.label}</span>
                </span>
              ) : null
            }
          />

          {/* Password Strength Meter */}
          {password && (
            <div className="space-y-1.5 px-0.5">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((level) => (
                  <div
                    key={level}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      strength.score >= level ? strength.colorClass : 'bg-[#C8E4D3]'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] text-[#668276]">
                Use 8+ chars with uppercase, lowercase, and a number.
              </p>
            </div>
          )}
        </div>

        <FormField
          id="signup-confirm-password"
          label="Confirm Password"
          icon={Lock}
          value={confirmPassword}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          showPasswordToggle
          isPasswordVisible={showConfirm}
          onTogglePassword={() => setShowConfirm((prev) => !prev)}
          error={errors.confirmPassword}
          onChange={(e) =>
            handleChange('confirmPassword', e.target.value, setConfirmPassword)
          }
          onBlur={() => handleBlur('confirmPassword', confirmPassword)}
        />

        {/* Terms Checkbox */}
        <div className="space-y-1 pt-0.5">
          <label className="group flex cursor-pointer items-start gap-2.5 text-xs select-none">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                const checked = e.target.checked;
                setAcceptTerms(checked);
                if (touched.acceptTerms) {
                  setErrors((prev) => ({
                    ...prev,
                    acceptTerms: validateField('acceptTerms', checked),
                  }));
                }
              }}
              className="sr-only"
            />
            <span
              className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ${
                acceptTerms
                  ? 'border-[#087A55] bg-[#087A55]'
                  : 'border-[#C8E4D3] bg-[#EAF5EF] group-hover:border-[#B8DDC8]'
              }`}
            >
              {acceptTerms && <Check className="h-3 w-3 stroke-[3] text-white" />}
            </span>
            <span className="leading-relaxed text-[#668276]">
              I agree to CodeRefine&apos;s{' '}
              <span className="text-[#173C30] underline decoration-[#C8E4D3] underline-offset-2">
                Terms of Service
              </span>{' '}
              and{' '}
              <span className="text-[#173C30] underline decoration-[#C8E4D3] underline-offset-2">
                Privacy Policy
              </span>
              .
            </span>
          </label>
          {errors.acceptTerms && (
            <p className="text-xs text-[#DC2626]">{errors.acceptTerms}</p>
          )}
        </div>

        <div className="pt-1.5">
          <PrimaryButton
            loading={isSubmitting}
            loadingText="Creating Account..."
            icon={ArrowRight}
          >
            Create Account
          </PrimaryButton>
        </div>
      </form>

      {/* Footer Link */}
      <div className="mt-5 border-t border-[#C8E4D3] pt-4 text-center text-xs text-[#668276]">
        Already have an account?{' '}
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
