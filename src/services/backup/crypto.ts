/**
 * Backup encryption on the device: AES-256-GCM (@noble/ciphers, audited, pure JS).
 * The key is derived from a recovery code the user keeps (scrypt), so a backup can be restored on a new phone.
 * The derived key is cached in the Keychain/Keystore (expo-secure-store) by the caller; the server only ever
 * receives ciphertext.
 */
import { gcm } from '@noble/ciphers/aes.js';
import { scrypt } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

const MAGIC = utf8ToBytes('YDB1'); // file format version
const SALT_LEN = 16;
const NONCE_LEN = 12;
// Recovery code alphabet: no 0/O/1/I/L to avoid misreading.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export type RandomBytes = (n: number) => Uint8Array;

/** "XXXX-XXXX-XXXX-XXXX-XXXX" — 20 symbols ≈ 99 bits of entropy. */
export function generateRecoveryCode(random: RandomBytes): string {
  const bytes = random(20);
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]);
  return [0, 4, 8, 12, 16].map((i) => chars.slice(i, i + 4).join('')).join('-');
}

export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function deriveKey(recoveryCode: string, salt: Uint8Array): Uint8Array {
  // N=2^15 keeps it ~1s on a mid-range phone in JS; r=8, p=1.
  return scrypt(utf8ToBytes(normalizeRecoveryCode(recoveryCode)), salt, { N: 2 ** 15, r: 8, p: 1, dkLen: 32 });
}

/** Layout: MAGIC(4) | salt(16) | nonce(12) | ciphertext+tag */
export function encryptBackup(plaintext: string, key: Uint8Array, salt: Uint8Array, random: RandomBytes): Uint8Array {
  if (key.length !== 32) throw new Error('key must be 32 bytes');
  const nonce = random(NONCE_LEN);
  const ct = gcm(key, nonce, MAGIC).encrypt(utf8ToBytes(plaintext));
  const out = new Uint8Array(MAGIC.length + SALT_LEN + NONCE_LEN + ct.length);
  out.set(MAGIC, 0);
  out.set(salt, MAGIC.length);
  out.set(nonce, MAGIC.length + SALT_LEN);
  out.set(ct, MAGIC.length + SALT_LEN + NONCE_LEN);
  return out;
}

export function readSalt(blob: Uint8Array): Uint8Array {
  checkMagic(blob);
  return blob.slice(MAGIC.length, MAGIC.length + SALT_LEN);
}

export function decryptBackup(blob: Uint8Array, key: Uint8Array): string {
  checkMagic(blob);
  const nonce = blob.slice(MAGIC.length + SALT_LEN, MAGIC.length + SALT_LEN + NONCE_LEN);
  const ct = blob.slice(MAGIC.length + SALT_LEN + NONCE_LEN);
  const pt = gcm(key, nonce, MAGIC).decrypt(ct); // throws on wrong key / tampering
  return new TextDecoder().decode(pt);
}

function checkMagic(blob: Uint8Array) {
  for (let i = 0; i < MAGIC.length; i++) if (blob[i] !== MAGIC[i]) throw new Error('not a Yadoub backup');
}

export const hex = { from: bytesToHex, to: hexToBytes };
