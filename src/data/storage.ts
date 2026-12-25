import type { StoreDatabase } from '../types/inventory';

const STORAGE_KEY = 'vastrastock_db_v1';
const USER_KEY = 'vastrastock_active_user_v1';

export function readDatabase(): StoreDatabase | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreDatabase;
    if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.variants)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeDatabase(db: StoreDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function clearDatabase(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function readActiveUserId(): string | null {
  try {
    return localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
}

export function writeActiveUserId(userId: string): void {
  try {
    localStorage.setItem(USER_KEY, userId);
  } catch {
    // ignore storage errors
  }
}
