import { randomBytes } from 'node:crypto';
import { generateRecoveryCode, deriveKey, encryptBackup, decryptBackup, readSalt, normalizeRecoveryCode } from './crypto';

const rnd = (n: number) => new Uint8Array(randomBytes(n));

describe('backup crypto', () => {
  const code = generateRecoveryCode(rnd);
  const salt = rnd(16);
  const key = deriveKey(code, salt);

  it('recovery code format', () => {
    expect(code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/);
    expect(code).not.toMatch(/[01OIL]/);
  });

  it('round-trips', () => {
    const data = JSON.stringify({ transactions: [{ amount: 3800, merchant: 'كودو' }] });
    const blob = encryptBackup(data, key, salt, rnd);
    expect(decryptBackup(blob, deriveKey(code, readSalt(blob)))).toBe(data);
  });

  it('ciphertext does not contain the plaintext', () => {
    const blob = encryptBackup('SECRET-MERCHANT-كودو', key, salt, rnd);
    expect(Buffer.from(blob).toString('utf8')).not.toContain('SECRET');
  });

  it('wrong recovery code fails', () => {
    const blob = encryptBackup('x', key, salt, rnd);
    expect(() => decryptBackup(blob, deriveKey('AAAA-AAAA-AAAA-AAAA-AAAA', salt))).toThrow();
  });

  it('tampering is detected', () => {
    const blob = encryptBackup('hello', key, salt, rnd);
    blob[blob.length - 1] ^= 1;
    expect(() => decryptBackup(blob, key)).toThrow();
  });

  it('accepts the code typed with spaces / lowercase', () => {
    expect(normalizeRecoveryCode(code.toLowerCase().replace(/-/g, ' '))).toBe(code.replace(/-/g, ''));
    expect(deriveKey(code.toLowerCase(), salt)).toEqual(key);
  });
});
