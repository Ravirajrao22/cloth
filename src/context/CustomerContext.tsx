import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { CustomerProfile } from '../types/inventory';
import {
  readCustomerCart,
  readCustomerProfile,
  writeCustomerCart,
  writeCustomerProfile,
  type StoredCartItem,
} from '../data/storage';
import { normalizePhone } from '../utils/format';

interface CustomerContextValue {
  cartItems: StoredCartItem[];
  cartCount: number;
  addToCart: (variantId: string, quantity?: number) => void;
  setCartQty: (variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  customer: CustomerProfile | null;
  signInCustomer: (name: string, phone: string) => void;
  signOutCustomer: () => void;
}

const CustomerContext = createContext<CustomerContextValue | null>(null);

export const CustomerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cartItems, setCartItems] = useState<StoredCartItem[]>(() => readCustomerCart());
  const [customer, setCustomer] = useState<CustomerProfile | null>(() => readCustomerProfile());

  useEffect(() => {
    writeCustomerCart(cartItems);
  }, [cartItems]);

  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  const addToCart = useCallback((variantId: string, quantity = 1) => {
    const addQty = Math.max(1, Math.floor(quantity));
    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.variantId === variantId);
      if (idx !== -1) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + addQty } : item
        );
      }
      return [...prev, { variantId, quantity: addQty }];
    });
  }, []);

  const setCartQty = useCallback((variantId: string, quantity: number) => {
    const nextQty = Math.floor(quantity);
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.variantId !== variantId));
    } else {
      setCartItems((prev) =>
        prev.map((i) => (i.variantId === variantId ? { ...i, quantity: nextQty } : i))
      );
    }
  }, []);

  const removeFromCart = useCallback((variantId: string) => {
    setCartItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const signInCustomer = useCallback((name: string, phone: string) => {
    const profile: CustomerProfile = {
      name: name.trim() || 'Guest Customer',
      phone: normalizePhone(phone),
    };
    setCustomer(profile);
    writeCustomerProfile(profile);
  }, []);

  const signOutCustomer = useCallback(() => {
    setCustomer(null);
    writeCustomerProfile(null);
  }, []);

  return (
    <CustomerContext.Provider
      value={{
        cartItems,
        cartCount,
        addToCart,
        setCartQty,
        removeFromCart,
        clearCart,
        customer,
        signInCustomer,
        signOutCustomer,
      }}
    >
      {children}
    </CustomerContext.Provider>
  );
};

export function useCustomer(): CustomerContextValue {
  const ctx = useContext(CustomerContext);
  if (!ctx) throw new Error('useCustomer must be used within CustomerProvider');
  return ctx;
}
