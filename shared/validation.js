export function validEmail(value) {
  if (typeof value !== 'string') return false;
  const email = value.trim();
  if (email.length > 254) return false;
  const parts = email.split('@');
  if (parts.length !== 2 || parts[0].length > 64 || !parts[0] ||
      !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(parts[0]) ||
      parts[0].startsWith('.') || parts[0].endsWith('.') || parts[0].includes('..')) return false;
  const labels = parts[1].split('.');
  return labels.length >= 2 && labels.every(label =>
    label.length >= 1 && label.length <= 63 && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(label)
  ) && /^[a-zA-Z]{2,}$/.test(labels.at(-1));
}
export function passwordRules(value = '') {
  return [
    ['At least 8 characters', value.length >= 8 && value.length <= 128],
    ['An uppercase letter', /[A-Z]/.test(value)],
    ['A lowercase letter', /[a-z]/.test(value)],
    ['A number', /[0-9]/.test(value)],
    ['A special character', /[^A-Za-z0-9\s]/.test(value)],
  ];
}
export function validPassword(value) {
  return typeof value === 'string' && passwordRules(value).every(([, valid]) => valid);
}
export function validateAuth(mode, data) {
  const errors = {};
  if (mode !== 'reset' && !validEmail(data.email)) errors.email = 'Enter a valid email address.';
  if (mode === 'signup' && (!data.name?.trim() || data.name.trim().length > 80)) errors.name = 'Enter your full name.';
  if (['signup', 'reset'].includes(mode)) {
    if (!validPassword(data.password)) errors.password = 'Meet all password requirements below.';
    if (!data.confirmPassword || data.password !== data.confirmPassword) errors.confirmPassword = 'Passwords do not match.';
  } else if (mode === 'login' && !data.password) errors.password = 'Enter your password.';
  return errors;
}
