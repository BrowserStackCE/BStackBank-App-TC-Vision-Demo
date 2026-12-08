import {
  firstError,
  validateAmount,
  validateEmail,
  validateOtp,
  validatePassword,
  validatePasswordMatch,
  validateRequired,
} from '@/utils/validation';

describe('validation utils', () => {
  it('validateRequired rejects blank values', () => {
    expect(validateRequired('  ', 'Name')).toBe('Name is required.');
    expect(validateRequired('Yash', 'Name')).toBeNull();
  });

  it('validateEmail checks format', () => {
    expect(validateEmail('')).toBe('Email is required.');
    expect(validateEmail('not-an-email')).toBe('Please enter a valid email address.');
    expect(validateEmail('user@example.com')).toBeNull();
  });

  it('validatePassword enforces strength rules', () => {
    expect(validatePassword('')).toBe('Password is required.');
    expect(validatePassword('Ab1')).toBe('Password must be at least 8 characters.');
    expect(validatePassword('lowercase1')).toBe('Password must contain at least one uppercase letter.');
    expect(validatePassword('UPPERCASE1')).toBe('Password must contain at least one lowercase letter.');
    expect(validatePassword('NoNumbers')).toBe('Password must contain at least one number.');
    expect(validatePassword('Valid1234')).toBeNull();
  });

  it('validatePasswordMatch compares both fields', () => {
    expect(validatePasswordMatch('a', 'b')).toBe('Passwords do not match.');
    expect(validatePasswordMatch('a', 'a')).toBeNull();
  });

  it('validateAmount requires a positive number', () => {
    expect(validateAmount('abc')).toBe('Please enter a valid amount greater than 0.');
    expect(validateAmount(0)).toBe('Please enter a valid amount greater than 0.');
    expect(validateAmount('12.5')).toBeNull();
  });

  it('validateOtp requires exactly 6 digits', () => {
    expect(validateOtp('12345')).toBe('Please enter a valid 6-digit OTP.');
    expect(validateOtp('12ab56')).toBe('Please enter a valid 6-digit OTP.');
    expect(validateOtp('123456')).toBeNull();
  });

  it('firstError returns the first failure or null', () => {
    expect(firstError(null, 'boom', 'later')).toBe('boom');
    expect(firstError(null, null)).toBeNull();
  });
});
