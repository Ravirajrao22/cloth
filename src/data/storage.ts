import type { CustomerProfile, StoreDatabase } from '../types/inventory';

const STORAGE_KEY = 'vastrastock_db_v1';
const USER_KEY = 'vastrastock_active_user_v1';
const CART_KEY = 'vastrastock_customer_cart_v1';
const CUSTOMER_KEY = 'vastrastock_customer_profile_v1';

export interface StoredCartItem {
  variantId: string;
  quantity: number;
}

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

export function readCustomerCart(): StoredCartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCustomerCart(items: StoredCartItem[]): void {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function readCustomerProfile(): CustomerProfile | null {
  try {
    const raw = localStorage.getItem(CUSTOMER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomerProfile;
    if (parsed && parsed.phone) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function writeCustomerProfile(profile: CustomerProfile | null): void {
  try {
    if (!profile) localStorage.removeItem(CUSTOMER_KEY);
    else localStorage.setItem(CUSTOMER_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}
