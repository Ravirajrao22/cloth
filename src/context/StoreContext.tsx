import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import type {
  Category,
  CustomerOrder,
  CustomerPaymentMethod,
  FulfilmentType,
  MovementType,
  OrderStatus,
  Product,
  ProductWithVariants,
  SaleItemInput,
  SaleReceipt,
  StaffUser,
  StockInItemInput,
  StockMovement,
  StoreDatabase,
  Supplier,
} from '../types/inventory';
import { getReservedMap, inventoryApi } from '../data/api';
import { getProductStatus } from '../utils/format';

interface StoreContextValue {
  db: StoreDatabase;
  productsWithVariants: ProductWithVariants[];
  reservedByVariant: Map<string, number>;
  getReservedStock: (variantId: string) => number;
  getAvailableStock: (variantId: string) => number;
  newOrdersCount: number;
  activeUser: StaffUser;
  setActiveUserId: (id: string) => void;
  resetDemoData: () => void;
  createProduct: (input: {
    name: string;
    category: Category;
    brand: string;
    fabric: string;
    supplierId: string;
    purchasePrice: number;
    sellingPrice: number;
    description: string;
    variants: Array<{
      size: string;
      colour: string;
      sku?: string;
      initialQuantity: number;
      lowStockLimit: number;
    }>;
  }) => Product;
  updateProduct: (input: {
    id: string;
    name: string;
    category: Category;
    brand: string;
    fabric: string;
    supplierId: string;
    purchasePrice: number;
    sellingPrice: number;
    description: string;
    variants: Array<{
      id?: string;
      size: string;
      colour: string;
      sku?: string;
      lowStockLimit: number;
      initialQuantity?: number;
    }>;
  }) => Product;
  deleteProduct: (productId: string) => void;
  recordStockIn: (input: {
    supplierId: string;
    date: string;
    referenceNo?: string;
    note?: string;
    items: StockInItemInput[];
  }) => { referenceNo: string; totalUnits: number };
  recordSale: (input: {
    items: SaleItemInput[];
    discountType: 'flat' | 'percent';
    discountValue: number;
    paymentMethod: 'Cash' | 'UPI' | 'Card';
    customerName?: string;
    customerPhone?: string;
    note?: string;
  }) => SaleReceipt;
  recordAdjustment: (input: {
    variantId: string;
    type: Extract<MovementType, 'return' | 'damage' | 'correction'>;
    quantity: number;
    note: string;
  }) => StockMovement;
  createSupplier: (input: Omit<Supplier, 'id' | 'createdAt'>) => Supplier;
  updateSupplier: (supplier: Supplier) => void;
  deleteSupplier: (supplierId: string) => void;
  placeCustomerOrder: (input: {
    items: Array<{ variantId: string; quantity: number }>;
    fulfilment: FulfilmentType;
    paymentMethod: CustomerPaymentMethod;
    customerName: string;
    customerPhone: string;
    deliveryAddress?: string;
    note?: string;
  }) => CustomerOrder;
  updateOrderStatus: (orderId: string, nextStatus: OrderStatus, note?: string) => CustomerOrder;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<StoreDatabase>(() => inventoryApi.loadDatabase());
  const [activeUserId, setActiveUserIdState] = useState<string>(() =>
    inventoryApi.getActiveUserId(db.staff[0]?.id ?? 'usr_rajesh')
  );

  const activeUser = useMemo<StaffUser>(() => {
    return db.staff.find((u) => u.id === activeUserId) ?? db.staff[0];
  }, [db.staff, activeUserId]);

  const setActiveUserId = useCallback((id: string) => {
    setActiveUserIdState(id);
    inventoryApi.setActiveUserId(id);
  }, []);

  const reservedByVariant = useMemo(() => getReservedMap(db.orders ?? []), [db.orders]);

  const variantsById = useMemo(
    () => new Map(db.variants.map((v) => [v.id, v])),
    [db.variants]
  );

  const getReservedStock = useCallback(
    (variantId: string) => reservedByVariant.get(variantId) ?? 0,
    [reservedByVariant]
  );

  const getAvailableStock = useCallback(
    (variantId: string) => {
      const v = variantsById.get(variantId);
      if (!v) return 0;
      return Math.max(0, v.quantity - (reservedByVariant.get(variantId) ?? 0));
    },
    [variantsById, reservedByVariant]
  );

  const newOrdersCount = useMemo(
    () => (db.orders ?? []).filter((o) => o.status === 'new').length,
    [db.orders]
  );

  const productsWithVariants = useMemo<ProductWithVariants[]>(() => {
    const supplierMap = new Map(db.suppliers.map((s) => [s.id, s.name]));
    const variantsByProduct = new Map<string, typeof db.variants>();
    for (const v of db.variants) {
      const list = variantsByProduct.get(v.productId);
      if (list) list.push(v);
      else variantsByProduct.set(v.productId, [v]);
    }
    return db.products.map((p) => {
      const vars = variantsByProduct.get(p.id) ?? [];
      const totalQuantity = vars.reduce((sum, v) => sum + v.quantity, 0);
      return {
        ...p,
        variants: vars,
        totalQuantity,
        status: getProductStatus(vars),
        supplierName: supplierMap.get(p.supplierId) ?? 'Unknown supplier',
      };
    });
  }, [db.products, db.variants, db.suppliers]);

  const resetDemoData = useCallback(() => {
    const seeded = inventoryApi.resetDemoData();
    setDb(seeded);
    setActiveUserIdState(seeded.staff[0].id);
    inventoryApi.setActiveUserId(seeded.staff[0].id);
  }, []);

  const createProduct = useCallback(
    (input: Parameters<StoreContextValue['createProduct']>[0]) => {
      const res = inventoryApi.createProduct({ ...input, user: activeUser.name });
      setDb(res.db);
      return res.product;
    },
    [activeUser.name]
  );

  const updateProduct = useCallback(
    (input: Parameters<StoreContextValue['updateProduct']>[0]) => {
      const res = inventoryApi.updateProduct({ ...input, user: activeUser.name });
      setDb(res.db);
      return res.product;
    },
    [activeUser.name]
  );

  const deleteProduct = useCallback((productId: string) => {
    setDb(inventoryApi.deleteProduct(productId));
  }, []);

  const recordStockIn = useCallback(
    (input: Parameters<StoreContextValue['recordStockIn']>[0]) => {
      const res = inventoryApi.recordStockIn({ ...input, user: activeUser.name });
      setDb(res.db);
      return { referenceNo: res.referenceNo, totalUnits: res.totalUnits };
    },
    [activeUser.name]
  );

  const recordSale = useCallback(
    (input: Parameters<StoreContextValue['recordSale']>[0]) => {
      const res = inventoryApi.recordSale({ ...input, user: activeUser.name });
      setDb(res.db);
      return res.receipt;
    },
    [activeUser.name]
  );

  const recordAdjustment = useCallback(
    (input: Parameters<StoreContextValue['recordAdjustment']>[0]) => {
      const res = inventoryApi.recordAdjustment({ ...input, user: activeUser.name });
      setDb(res.db);
      return res.movement;
    },
    [activeUser.name]
  );

  const createSupplier = useCallback((input: Omit<Supplier, 'id' | 'createdAt'>) => {
    const res = inventoryApi.createSupplier(input);
    setDb(res.db);
    return res.supplier;
  }, []);

  const updateSupplier = useCallback((supplier: Supplier) => {
    setDb(inventoryApi.updateSupplier(supplier));
  }, []);

  const deleteSupplier = useCallback((supplierId: string) => {
    setDb(inventoryApi.deleteSupplier(supplierId));
  }, []);

  const placeCustomerOrder = useCallback(
    (input: Parameters<StoreContextValue['placeCustomerOrder']>[0]) => {
      const res = inventoryApi.placeCustomerOrder(input);
      setDb(res.db);
      return res.order;
    },
    []
  );

  const updateOrderStatus = useCallback(
    (orderId: string, nextStatus: OrderStatus, note?: string) => {
      const res = inventoryApi.updateOrderStatus({
        orderId,
        nextStatus,
        user: activeUser.name,
        note,
      });
      setDb(res.db);
      return res.order;
    },
    [activeUser.name]
  );

  return (
    <StoreContext.Provider
      value={{
        db,
        productsWithVariants,
        reservedByVariant,
        getReservedStock,
        getAvailableStock,
        newOrdersCount,
        activeUser,
        setActiveUserId,
        resetDemoData,
        createProduct,
        updateProduct,
        deleteProduct,
        recordStockIn,
        recordSale,
        recordAdjustment,
        createSupplier,
        updateSupplier,
        deleteSupplier,
        placeCustomerOrder,
        updateOrderStatus,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
