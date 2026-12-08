const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email) {
  const trimmed = (email || '').trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function validateLoginPassword(password) {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return '';
}

export function validateSignupPassword(password) {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < 8) {
    return 'Use at least 8 characters.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
    return 'Include both uppercase and lowercase letters.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Include at least one number.';
  }
  return '';
}

export function validateFullName(name) {
  const trimmed = (name || '').trim();
  if (!trimmed) {
    return 'Full name is required.';
  }
  if (trimmed.length < 2) {
    return 'Name must be at least 2 characters.';
  }
  return '';
}

export function getPasswordStrength(password = '') {
  const checks = {
    length: password.length >= 8,
    mixedCase: /[A-Z]/.test(password) && /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const score = Object.values(checks).filter(Boolean).length;
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = [
    'bg-[#C8E4D3]',
    'bg-[#DC2626]',
    'bg-[#32A879]',
    'bg-[#176B50]',
    'bg-[#087A55]',
  ];

  return {
    score,
    label: labels[score] || '',
    colorClass: colors[score] || 'bg-[#C8E4D3]',
    checks,
  };
}
