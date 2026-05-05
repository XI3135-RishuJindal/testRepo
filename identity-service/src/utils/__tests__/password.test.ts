import { hashPassword, verifyPassword, validatePasswordStrength } from '../password';

describe('password utilities', () => {
  it('hashes and verifies a password', async () => {
    const hash = await hashPassword('SecurePass1');
    expect(await verifyPassword('SecurePass1', hash)).toBe(true);
    expect(await verifyPassword('WrongPass1', hash)).toBe(false);
  });

  it('validates password strength', () => {
    expect(validatePasswordStrength('short')).not.toBeNull();
    expect(validatePasswordStrength('alllowercase1')).not.toBeNull();
    expect(validatePasswordStrength('ALLUPPERCASE1')).not.toBeNull();
    expect(validatePasswordStrength('NoDigitsHere')).not.toBeNull();
    expect(validatePasswordStrength('ValidPass1')).toBeNull();
  });
});
