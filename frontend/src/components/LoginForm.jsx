import { useState } from 'react';
import { ArrowRight, Check, Lock, Mail, ShieldCheck } from 'lucide-react';
import { loginUser } from '../services/authApi';
import { validateEmail, validateLoginPassword } from '../utils/validation';
import { FormField, PrimaryButton, StatusBanner } from './AuthFormPrimitives';

export default function LoginForm({ onNavigate, onAuthSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const validateField = (field, value) => {
    if (field === 'email') return validateEmail(value);
    if (field === 'password') return validateLoginPassword(value);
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
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    const nextErrors = {
      email: validateEmail(email),
      password: validateLoginPassword(password),
    };
    setErrors(nextErrors);
    setTouched({ email: true, password: true });

    if (nextErrors.email || nextErrors.password) {
      setShakeKey((k) => k + 1);
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await loginUser({
        email: email.trim(),
        password,
        rememberMe,
      });
      onAuthSuccess(session);
    } catch (err) {
      setSubmitError(err.message || 'Invalid credentials. Please try again.');
      setShakeKey((k) => k + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div key={shakeKey} className={shakeKey > 0 && (errors.email || errors.password || submitError) ? 'animate-shake' : ''}>
      {/* Card Header */}
      <div className="mb-6 space-y-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C8E4D3] bg-[#DCEFE5] px-2.5 py-0.5 text-[11px] font-medium text-[#173C30]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#087A55]" />
          <span>Secure Workspace Access</span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-[#173C30] sm:text-[26px]">
          Welcome Back!
        </h2>
        <p className="text-sm text-[#668276]">
          Sign in to continue reviewing and optimizing your codebase.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <StatusBanner type="error" message={submitError} />

        <FormField
          id="login-email"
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

        <FormField
          id="login-password"
          label="Password"
          icon={Lock}
          value={password}
          placeholder="Enter your password"
          autoComplete="current-password"
          showPasswordToggle
          isPasswordVisible={showPassword}
          onTogglePassword={() => setShowPassword((prev) => !prev)}
          error={errors.password}
          onChange={(e) => handleChange('password', e.target.value, setPassword)}
          onBlur={() => handleBlur('password', password)}
        />

        {/* Remember Me & Forgot Password */}
        <div className="flex items-center justify-between pt-0.5 text-xs">
          <label className="group flex cursor-pointer items-center gap-2.5 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-colors duration-150 ${
                rememberMe
                  ? 'border-[#087A55] bg-[#087A55]'
                  : 'border-[#C8E4D3] bg-[#EAF5EF] group-hover:border-[#B8DDC8]'
              }`}
            >
              {rememberMe && <Check className="h-3 w-3 stroke-[3] text-white" />}
            </span>
            <span className="text-[#668276] transition-colors group-hover:text-[#173C30]">
              Remember Me
            </span>
          </label>

          <button
            type="button"
            onClick={() => onNavigate('forgot-password')}
            className="cursor-pointer font-medium text-[#087A55] transition-colors hover:text-[#065E43] hover:underline focus:outline-none focus-visible:underline"
          >
            Forgot Password?
          </button>
        </div>

        <div className="pt-2">
          <PrimaryButton
            loading={isSubmitting}
            loadingText="Signing In..."
            icon={ArrowRight}
          >
            Sign In
          </PrimaryButton>
        </div>
      </form>

      {/* Footer Link */}
      <div className="mt-6 border-t border-[#C8E4D3] pt-5 text-center text-xs text-[#668276]">
        New to CodeRefine?{' '}
        <button
          type="button"
          onClick={() => onNavigate('signup')}
          className="cursor-pointer font-semibold text-[#173C30] underline decoration-[#087A55] underline-offset-4 transition-colors hover:text-[#065E43]"
        >
          Create New Account
        </button>
      </div>
    </div>
  );
}
