import * as SecureStore from 'expo-secure-store';
import * as ExpoCrypto from 'expo-crypto';
import { backend } from '../backend';
import { encryptBackup, decryptBackup, deriveKey, generateRecoveryCode, readSalt, hex } from './crypto';
import { exportData, importData } from '../../data/backupData';
import type { Db } from '../../data/repo';
import { SECURE_KEYS } from '../../config';

const KEY_ITEM = SECURE_KEYS[0];
const SALT_ITEM = 'yadoub.backup.salt';
const random = (n: number) => ExpoCrypto.getRandomBytes(n);

/** First-time setup: returns the recovery code to show ONCE. The derived key is cached in the Keychain. */
export async function setupBackupKey(): Promise<string> {
  const code = generateRecoveryCode(random);
  const salt = random(16);
  await SecureStore.setItemAsync(KEY_ITEM, hex.from(deriveKey(code, salt)));
  await SecureStore.setItemAsync(SALT_ITEM, hex.from(salt));
  return code;
}

export async function backupNow(db: Db) {
  const k = await SecureStore.getItemAsync(KEY_ITEM);
  const salt = await SecureStore.getItemAsync(SALT_ITEM);
  if (!k || !salt) throw new Error('backup key not set up');
  const blob = encryptBackup(exportData(db), hex.to(k), hex.to(salt), random);
  return backend.uploadBackup(blob);
}

/** New phone: download, derive the key from the recovery code, decrypt, and replace local data. */
export async function restore(recoveryCode: string, db?: Db): Promise<string | null> {
  const blob = await backend.downloadBackup();
  if (!blob) return null;
  const salt = readSalt(blob);
  const key = deriveKey(recoveryCode, salt);
  const json = decryptBackup(blob, key);
  await SecureStore.setItemAsync(KEY_ITEM, hex.from(key));
  await SecureStore.setItemAsync(SALT_ITEM, hex.from(salt));
  if (db) importData(db, json);
  return json;
}
