/**
 * Single Data-Access Layer for VastraStock.
 *
 * Every read and write goes through this module. To connect a real backend API
 * later, replace the storage calls inside these functions with `fetch(...)`
 * calls while keeping the exported function signatures and domain rules intact.
 *
 * Core invariant: variant stock quantity ONLY changes through stock movements,
 * and can NEVER drop below zero.
 */

import type {
  Category,
  CustomerOrder,
  CustomerPaymentMethod,
  FulfilmentType,
  MovementType,
  OrderItem,
  OrderStatus,
  Product,
  SaleItemInput,
  SaleReceipt,
  StockInItemInput,
  StockMovement,
  StoreDatabase,
  Supplier,
  Variant,
} from '../types/inventory';
import { createSeedDatabase } from './seed';
import {
  clearDatabase,
  readActiveUserId,
  readDatabase,
  writeActiveUserId,
  writeDatabase,
} from './storage';
import { generateSku, makeId } from '../utils/sku';
import { normalizePhone } from '../utils/format';

export const FREE_DELIVERY_THRESHOLD = 1999;
export const FLAT_DELIVERY_FEE = 99;

export function isReservingOrderStatus(status: OrderStatus): boolean {
  return status !== 'completed' && status !== 'cancelled';
}

export function getReservedMap(orders: CustomerOrder[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const order of orders) {
    if (!isReservingOrderStatus(order.status)) continue;
    for (const item of order.items) {
      map.set(item.variantId, (map.get(item.variantId) ?? 0) + item.quantity);
    }
  }
  return map;
}

function ensureDb(): StoreDatabase {
  const existing = readDatabase();
  if (existing) {
    // Graceful upgrade from v1 (before orders existed)
    if (!Array.isArray(existing.orders) || !existing.nextOrderSeq) {
      const upgraded: StoreDatabase = {
        ...existing,
        version: 2,
        orders: Array.isArray(existing.orders) ? existing.orders : [],
        nextOrderSeq: existing.nextOrderSeq || 2001,
      };
      writeDatabase(upgraded);
      return upgraded;
    }
    return existing;
  }
  const seeded = createSeedDatabase();
  writeDatabase(seeded);
  return seeded;
}

function saveDb(db: StoreDatabase): StoreDatabase {
  writeDatabase(db);
  return db;
}

export const inventoryApi = {
  loadDatabase(): StoreDatabase {
    return ensureDb();
  },

  resetDemoData(): StoreDatabase {
    clearDatabase();
    const seeded = createSeedDatabase();
    return saveDb(seeded);
  },

  getActiveUserId(fallbackId: string): string {
    return readActiveUserId() ?? fallbackId;
  },

  setActiveUserId(userId: string): void {
    writeActiveUserId(userId);
  },

  // ---------------------------------------------------------------------------
  // Products & Variants
  // ---------------------------------------------------------------------------

  createProduct(input: {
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
    user: string;
  }): { db: StoreDatabase; product: Product } {
    const db = ensureDb();
    const trimmedName = input.name.trim();
    if (!trimmedName) throw new Error('Product name is required.');
    if (input.purchasePrice < 0 || input.sellingPrice < 0) {
      throw new Error('Prices cannot be negative.');
    }
    if (input.variants.length === 0) {
      throw new Error('Add at least one size and colour variant.');
    }

    const existingSkus = new Set(db.variants.map((v) => v.sku.toUpperCase()));
    const now = new Date().toISOString();
    const product: Product = {
      id: makeId('prod'),
      name: trimmedName,
      category: input.category,
      brand: input.brand.trim() || 'House Brand',
      fabric: input.fabric.trim() || 'Cotton',
      supplierId: input.supplierId,
      purchasePrice: Number(input.purchasePrice),
      sellingPrice: Number(input.sellingPrice),
      description: input.description.trim(),
      createdAt: now,
      updatedAt: now,
    };

    const newVariants: Variant[] = [];
    const newMovements: StockMovement[] = [];
    const refNo = `DLV-${db.nextDeliverySeq}`;
    let hasOpeningStock = false;

    for (const vInput of input.variants) {
      const qty = Math.floor(Number(vInput.initialQuantity) || 0);
      if (qty < 0) throw new Error('Opening stock quantity cannot be negative.');
      const lowLimit = Math.max(0, Math.floor(Number(vInput.lowStockLimit) || 0));
      const candidateSku = (vInput.sku || '').trim().toUpperCase();
      const sku =
        candidateSku && !existingSkus.has(candidateSku)
          ? candidateSku
          : generateSku(product.category, product.name, vInput.size, vInput.colour, existingSkus);
      existingSkus.add(sku);

      const variant: Variant = {
        id: makeId('var'),
        productId: product.id,
        size: vInput.size.trim(),
        colour: vInput.colour.trim(),
        sku,
        quantity: qty,
        lowStockLimit: lowLimit,
      };
      newVariants.push(variant);

      if (qty > 0) {
        hasOpeningStock = true;
        newMovements.push({
          id: makeId('mov'),
          type: 'purchase',
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          category: product.category,
          sku: variant.sku,
          variantLabel: `${variant.size} / ${variant.colour}`,
          quantityChange: qty,
          quantity: qty,
          unitPrice: product.purchasePrice,
          supplierId: product.supplierId,
          referenceNo: refNo,
          date: now,
          user: input.user,
          note: 'Opening stock added with new product',
        });
      }
    }

    const updatedDb: StoreDatabase = {
      ...db,
      products: [product, ...db.products],
      variants: [...db.variants, ...newVariants],
      movements: [...newMovements, ...db.movements],
      nextDeliverySeq: hasOpeningStock ? db.nextDeliverySeq + 1 : db.nextDeliverySeq,
    };

    return { db: saveDb(updatedDb), product };
  },

  updateProduct(input: {
    id: string;
    name: string;
    category: Category;
    brand: string;
    fabric: string;
    supplierId: string;
    purchasePrice: number;
    sellingPrice: number;
    description: string;
    /** Existing variants retain their quantity; only metadata / lowStockLimit / SKU can change */
    variants: Array<{
      id?: string;
      size: string;
      colour: string;
      sku?: string;
      lowStockLimit: number;
      initialQuantity?: number;
    }>;
    user: string;
  }): { db: StoreDatabase; product: Product } {
    const db = ensureDb();
    const existing = db.products.find((p) => p.id === input.id);
    if (!existing) throw new Error('Product not found.');
    const trimmedName = input.name.trim();
    if (!trimmedName) throw new Error('Product name is required.');
    if (input.purchasePrice < 0 || input.sellingPrice < 0) {
      throw new Error('Prices cannot be negative.');
    }
    if (input.variants.length === 0) {
      throw new Error('Keep at least one variant on the product.');
    }

    const now = new Date().toISOString();
    const updatedProduct: Product = {
      ...existing,
      name: trimmedName,
      category: input.category,
      brand: input.brand.trim() || 'House Brand',
      fabric: input.fabric.trim() || 'Cotton',
      supplierId: input.supplierId,
      purchasePrice: Number(input.purchasePrice),
      sellingPrice: Number(input.sellingPrice),
      description: input.description.trim(),
      updatedAt: now,
    };

    const otherVariants = db.variants.filter((v) => v.productId !== input.id);
    const oldVariantsMap = new Map(
      db.variants.filter((v) => v.productId === input.id).map((v) => [v.id, v])
    );
    const usedSkus = new Set(otherVariants.map((v) => v.sku.toUpperCase()));

    const nextProductVariants: Variant[] = [];
    const newMovements: StockMovement[] = [];

    for (const vInput of input.variants) {
      const lowLimit = Math.max(0, Math.floor(Number(vInput.lowStockLimit) || 0));
      if (vInput.id && oldVariantsMap.has(vInput.id)) {
        const prev = oldVariantsMap.get(vInput.id)!;
        const desiredSku = (vInput.sku || prev.sku).trim().toUpperCase();
        const sku =
          desiredSku && !usedSkus.has(desiredSku)
            ? desiredSku
            : generateSku(updatedProduct.category, updatedProduct.name, vInput.size, vInput.colour, usedSkus);
        usedSkus.add(sku);
        nextProductVariants.push({
          ...prev,
          size: vInput.size.trim(),
          colour: vInput.colour.trim(),
          sku,
          lowStockLimit: lowLimit,
        });
      } else {
        const qty = Math.floor(Number(vInput.initialQuantity) || 0);
        if (qty < 0) throw new Error('Opening stock cannot be negative.');
        const desiredSku = (vInput.sku || '').trim().toUpperCase();
        const sku =
          desiredSku && !usedSkus.has(desiredSku)
            ? desiredSku
            : generateSku(updatedProduct.category, updatedProduct.name, vInput.size, vInput.colour, usedSkus);
        usedSkus.add(sku);
        const variant: Variant = {
          id: makeId('var'),
          productId: updatedProduct.id,
          size: vInput.size.trim(),
          colour: vInput.colour.trim(),
          sku,
          quantity: qty,
          lowStockLimit: lowLimit,
        };
        nextProductVariants.push(variant);

        if (qty > 0) {
          newMovements.push({
            id: makeId('mov'),
            type: 'purchase',
            productId: updatedProduct.id,
            variantId: variant.id,
            productName: updatedProduct.name,
            category: updatedProduct.category,
            sku: variant.sku,
            variantLabel: `${variant.size} / ${variant.colour}`,
            quantityChange: qty,
            quantity: qty,
            unitPrice: updatedProduct.purchasePrice,
            supplierId: updatedProduct.supplierId,
            date: now,
            user: input.user,
            note: 'Opening stock for newly added variant',
          });
        }
      }
    }

    const updatedDb: StoreDatabase = {
      ...db,
      products: db.products.map((p) => (p.id === updatedProduct.id ? updatedProduct : p)),
      variants: [...otherVariants, ...nextProductVariants],
      movements: [...newMovements, ...db.movements],
    };

    return { db: saveDb(updatedDb), product: updatedProduct };
  },

  deleteProduct(productId: string): StoreDatabase {
    const db = ensureDb();
    const updatedDb: StoreDatabase = {
      ...db,
      products: db.products.filter((p) => p.id !== productId),
      variants: db.variants.filter((v) => v.productId !== productId),
      // Keep movements so historical sales reports remain accurate
    };
    return saveDb(updatedDb);
  },

  // ---------------------------------------------------------------------------
  // Stock Movements (ONLY way stock quantities change)
  // ---------------------------------------------------------------------------

  recordStockIn(input: {
    supplierId: string;
    date: string; // YYYY-MM-DD or ISO
    referenceNo?: string;
    note?: string;
    user: string;
    items: StockInItemInput[];
  }): { db: StoreDatabase; referenceNo: string; totalUnits: number } {
    const db = ensureDb();
    if (!input.supplierId) throw new Error('Please choose a supplier.');
    const validItems = input.items.filter((i) => i.variantId && i.quantity > 0);
    if (validItems.length === 0) {
      throw new Error('Add at least one item with quantity greater than 0.');
    }

    const productsById = new Map(db.products.map((p) => [p.id, p]));
    const variantsById = new Map(db.variants.map((v) => [v.id, { ...v }]));

    const refNo = input.referenceNo?.trim() || `DLV-${db.nextDeliverySeq}`;
    const movementDate =
      input.date.length === 10
        ? new Date(`${input.date}T${new Date().toTimeString().slice(0, 8)}`).toISOString()
        : input.date;

    const newMovements: StockMovement[] = [];
    let totalUnits = 0;

    for (const item of validItems) {
      const qty = Math.floor(Number(item.quantity));
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error('Quantity must be a positive whole number.');
      }
      const unitCost = Number(item.unitCost);
      if (!Number.isFinite(unitCost) || unitCost < 0) {
        throw new Error('Unit cost cannot be negative.');
      }
      const variant = variantsById.get(item.variantId);
      if (!variant) throw new Error('One of the selected items no longer exists.');
      const product = productsById.get(variant.productId);
      if (!product) throw new Error('Product for selected item no longer exists.');

      variant.quantity += qty;
      totalUnits += qty;

      newMovements.push({
        id: makeId('mov'),
        type: 'purchase',
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        category: product.category,
        sku: variant.sku,
        variantLabel: `${variant.size} / ${variant.colour}`,
        quantityChange: qty,
        quantity: qty,
        unitPrice: unitCost,
        supplierId: input.supplierId,
        referenceNo: refNo,
        date: movementDate,
        user: input.user,
        note: input.note?.trim() || 'Supplier delivery',
      });
    }

    const updatedDb: StoreDatabase = {
      ...db,
      variants: Array.from(variantsById.values()),
      movements: [...newMovements, ...db.movements].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
      nextDeliverySeq: db.nextDeliverySeq + 1,
    };

    return { db: saveDb(updatedDb), referenceNo: refNo, totalUnits };
  },

  recordSale(input: {
    items: SaleItemInput[];
    discountType: 'flat' | 'percent';
    discountValue: number;
    paymentMethod: 'Cash' | 'UPI' | 'Card';
    customerName?: string;
    customerPhone?: string;
    note?: string;
    user: string;
  }): { db: StoreDatabase; receipt: SaleReceipt } {
    const db = ensureDb();
    if (input.items.length === 0) {
      throw new Error('Add at least one item to the cart before completing the sale.');
    }

    const productsById = new Map(db.products.map((p) => [p.id, p]));
    const variantsById = new Map(db.variants.map((v) => [v.id, { ...v }]));

    // Combine duplicate variantIds if any before validating stock
    const qtyRequested = new Map<string, number>();
    for (const item of input.items) {
      const qty = Math.floor(Number(item.quantity));
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error('Sale quantity must be at least 1.');
      }
      qtyRequested.set(item.variantId, (qtyRequested.get(item.variantId) ?? 0) + qty);
    }

    const reservedMap = getReservedMap(db.orders);
    for (const [variantId, totalReq] of qtyRequested.entries()) {
      const variant = variantsById.get(variantId);
      if (!variant) throw new Error('One of the items in your cart was removed.');
      const product = productsById.get(variant.productId);
      const reserved = reservedMap.get(variantId) ?? 0;
      const available = Math.max(0, variant.quantity - reserved);
      if (available - totalReq < 0) {
        const resNote = reserved > 0 ? ` (${reserved} reserved for online orders)` : '';
        throw new Error(
          `Not enough available stock for ${product?.name ?? variant.sku} (${variant.size} / ${variant.colour}). Available: ${available}${resNote}, requested: ${totalReq}.`
        );
      }
    }

    const subtotal = input.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const rawDiscountVal = Math.max(0, Number(input.discountValue) || 0);
    const discountAmount =
      input.discountType === 'percent'
        ? Math.min(subtotal, Math.round((subtotal * Math.min(100, rawDiscountVal)) / 100))
        : Math.min(subtotal, Math.round(rawDiscountVal));
    const total = Math.max(0, subtotal - discountAmount);

    const receiptNo = `INV-${db.nextReceiptSeq}`;
    const now = new Date().toISOString();
    const newMovements: StockMovement[] = [];
    const receiptLines: SaleReceipt['lines'] = [];

    let allocatedDiscount = 0;
    input.items.forEach((item, idx) => {
      const qty = Math.floor(Number(item.quantity));
      const variant = variantsById.get(item.variantId)!;
      const product = productsById.get(variant.productId)!;
      const lineTotal = qty * item.unitPrice;

      // Allocate discount proportionally so reports net sales match receipts
      let lineDiscount = 0;
      if (discountAmount > 0 && subtotal > 0) {
        if (idx === input.items.length - 1) {
          lineDiscount = Math.max(0, discountAmount - allocatedDiscount);
        } else {
          lineDiscount = Math.round((lineTotal / subtotal) * discountAmount);
          allocatedDiscount += lineDiscount;
        }
      }

      variant.quantity -= qty;

      newMovements.push({
        id: makeId('mov'),
        type: 'sale',
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        category: product.category,
        sku: variant.sku,
        variantLabel: `${variant.size} / ${variant.colour}`,
        quantityChange: -qty,
        quantity: qty,
        unitPrice: item.unitPrice,
        discountAmount: lineDiscount,
        referenceNo: receiptNo,
        customerName: input.customerName?.trim() || 'Walk-in Customer',
        customerPhone: input.customerPhone?.trim() || undefined,
        paymentMethod: input.paymentMethod,
        date: now,
        user: input.user,
        note: input.note?.trim() || (discountAmount > 0 ? 'Counter sale with discount' : 'Counter sale'),
      });

      receiptLines.push({
        sku: variant.sku,
        productName: product.name,
        variantLabel: `${variant.size} / ${variant.colour}`,
        quantity: qty,
        unitPrice: item.unitPrice,
        lineTotal,
      });
    });

    const receipt: SaleReceipt = {
      receiptNo,
      date: now,
      cashier: input.user,
      customerName: input.customerName?.trim() || 'Walk-in Customer',
      customerPhone: input.customerPhone?.trim() || undefined,
      paymentMethod: input.paymentMethod,
      lines: receiptLines,
      subtotal,
      discountType: input.discountType,
      discountValue: rawDiscountVal,
      discountAmount,
      total,
    };

    const updatedDb: StoreDatabase = {
      ...db,
      variants: Array.from(variantsById.values()),
      movements: [...newMovements, ...db.movements].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
      nextReceiptSeq: db.nextReceiptSeq + 1,
    };

    return { db: saveDb(updatedDb), receipt };
  },

  recordAdjustment(input: {
    variantId: string;
    type: Extract<MovementType, 'return' | 'damage' | 'correction'>;
    /** For 'return' and 'damage', positive quantity. For 'correction', target counted quantity. */
    quantity: number;
    note: string;
    user: string;
  }): { db: StoreDatabase; movement: StockMovement } {
    const db = ensureDb();
    const variantIndex = db.variants.findIndex((v) => v.id === input.variantId);
    if (variantIndex === -1) throw new Error('Variant not found.');
    const variant = { ...db.variants[variantIndex] };
    const product = db.products.find((p) => p.id === variant.productId);
    if (!product) throw new Error('Product not found.');

    const trimmedNote = input.note.trim();
    if (!trimmedNote) {
      throw new Error('Please add a short reason/note for this stock change.');
    }

    const inputQty = Math.floor(Number(input.quantity));
    if (!Number.isFinite(inputQty) || inputQty < 0) {
      throw new Error('Quantity cannot be negative.');
    }

    let delta = 0;
    if (input.type === 'return') {
      if (inputQty <= 0) throw new Error('Return quantity must be at least 1.');
      delta = inputQty;
    } else if (input.type === 'damage') {
      if (inputQty <= 0) throw new Error('Damaged quantity must be at least 1.');
      if (variant.quantity - inputQty < 0) {
        throw new Error(
          `Cannot mark ${inputQty} damaged. Only ${variant.quantity} in stock.`
        );
      }
      delta = -inputQty;
    } else {
      // correction: inputQty is the new physical count
      delta = inputQty - variant.quantity;
      if (delta === 0) {
        throw new Error('New counted stock is the same as the current stock.');
      }
    }

    const nextQty = variant.quantity + delta;
    if (nextQty < 0) {
      throw new Error('Stock cannot go below zero.');
    }

    variant.quantity = nextQty;
    const movement: StockMovement = {
      id: makeId('mov'),
      type: input.type,
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      category: product.category,
      sku: variant.sku,
      variantLabel: `${variant.size} / ${variant.colour}`,
      quantityChange: delta,
      quantity: Math.abs(delta),
      unitPrice: input.type === 'return' ? product.sellingPrice : product.purchasePrice,
      date: new Date().toISOString(),
      user: input.user,
      note: trimmedNote,
    };

    const nextVariants = [...db.variants];
    nextVariants[variantIndex] = variant;

    const updatedDb: StoreDatabase = {
      ...db,
      variants: nextVariants,
      movements: [movement, ...db.movements],
    };

    return { db: saveDb(updatedDb), movement };
  },

  // ---------------------------------------------------------------------------
  // Suppliers
  // ---------------------------------------------------------------------------

  createSupplier(input: Omit<Supplier, 'id' | 'createdAt'>): { db: StoreDatabase; supplier: Supplier } {
    const db = ensureDb();
    if (!input.name.trim()) throw new Error('Supplier name is required.');
    const supplier: Supplier = {
      id: makeId('sup'),
      name: input.name.trim(),
      contactPerson: input.contactPerson.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      city: input.city.trim(),
      address: input.address.trim(),
      gstNumber: input.gstNumber.trim().toUpperCase(),
      notes: input.notes.trim(),
      createdAt: new Date().toISOString(),
    };
    const updatedDb: StoreDatabase = {
      ...db,
      suppliers: [supplier, ...db.suppliers],
    };
    return { db: saveDb(updatedDb), supplier };
  },

  updateSupplier(supplier: Supplier): StoreDatabase {
    const db = ensureDb();
    if (!supplier.name.trim()) throw new Error('Supplier name is required.');
    const updatedDb: StoreDatabase = {
      ...db,
      suppliers: db.suppliers.map((s) =>
        s.id === supplier.id
          ? {
              ...supplier,
              name: supplier.name.trim(),
              contactPerson: supplier.contactPerson.trim(),
              phone: supplier.phone.trim(),
              email: supplier.email.trim(),
              city: supplier.city.trim(),
              address: supplier.address.trim(),
              gstNumber: supplier.gstNumber.trim().toUpperCase(),
              notes: supplier.notes.trim(),
            }
          : s
      ),
    };
    return saveDb(updatedDb);
  },

  deleteSupplier(supplierId: string): StoreDatabase {
    const db = ensureDb();
    const linked = db.products.some((p) => p.supplierId === supplierId);
    if (linked) {
      throw new Error(
        'This supplier is linked to existing products. Change their supplier before deleting.'
      );
    }
    const updatedDb: StoreDatabase = {
      ...db,
      suppliers: db.suppliers.filter((s) => s.id !== supplierId),
    };
    return saveDb(updatedDb);
  },

  // ---------------------------------------------------------------------------
  // Online Customer Orders & Stock Reservations
  // ---------------------------------------------------------------------------

  placeCustomerOrder(input: {
    items: Array<{ variantId: string; quantity: number }>;
    fulfilment: FulfilmentType;
    paymentMethod: CustomerPaymentMethod;
    customerName: string;
    customerPhone: string;
    deliveryAddress?: string;
    note?: string;
  }): { db: StoreDatabase; order: CustomerOrder } {
    const db = ensureDb();
    const trimmedName = input.customerName.trim();
    const phoneDigits = normalizePhone(input.customerPhone);
    if (!trimmedName) throw new Error('Please enter your name.');
    if (phoneDigits.length < 10) {
      throw new Error('Please enter a valid 10-digit phone number.');
    }
    if (input.fulfilment === 'delivery' && !input.deliveryAddress?.trim()) {
      throw new Error('Please enter your delivery address.');
    }
    if (input.items.length === 0) {
      throw new Error('Your shopping bag is empty.');
    }

    const productsById = new Map(db.products.map((p) => [p.id, p]));
    const variantsById = new Map(db.variants.map((v) => [v.id, v]));
    const reservedMap = getReservedMap(db.orders);

    // Combine duplicate variants before rechecking availability
    const combinedQty = new Map<string, number>();
    for (const item of input.items) {
      const qty = Math.floor(Number(item.quantity));
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error('Please select at least 1 piece per item.');
      }
      combinedQty.set(item.variantId, (combinedQty.get(item.variantId) ?? 0) + qty);
    }

    const orderItems: OrderItem[] = [];
    for (const [variantId, qty] of combinedQty.entries()) {
      const variant = variantsById.get(variantId);
      if (!variant) {
        throw new Error('One of the styles in your bag is no longer available.');
      }
      const product = productsById.get(variant.productId);
      if (!product) {
        throw new Error('One of the styles in your bag is no longer available.');
      }
      const reserved = reservedMap.get(variantId) ?? 0;
      const available = Math.max(0, variant.quantity - reserved);

      // Customer-friendly message: never reveals exact stock counts!
      if (available <= 0) {
        throw new Error(
          `Sorry, "${product.name}" (${variant.size} / ${variant.colour}) just went out of stock. Please remove it from your bag.`
        );
      }
      if (qty > available) {
        throw new Error(
          `Sorry, we don't have that many pieces of "${product.name}" (${variant.size} / ${variant.colour}) available right now. Please reduce the quantity.`
        );
      }

      orderItems.push({
        variantId: variant.id,
        productId: product.id,
        productName: product.name,
        category: product.category,
        sku: variant.sku,
        size: variant.size,
        colour: variant.colour,
        variantLabel: `${variant.size} / ${variant.colour}`,
        quantity: qty,
        unitPrice: product.sellingPrice,
        lineTotal: qty * product.sellingPrice,
      });
    }

    const subtotal = orderItems.reduce((s, i) => s + i.lineTotal, 0);
    const deliveryFee =
      input.fulfilment === 'delivery' && subtotal < FREE_DELIVERY_THRESHOLD
        ? FLAT_DELIVERY_FEE
        : 0;
    const total = subtotal + deliveryFee;
    const now = new Date().toISOString();
    const orderNo = `ORD-${db.nextOrderSeq}`;

    const order: CustomerOrder = {
      id: makeId('ord'),
      orderNo,
      status: 'new',
      fulfilment: input.fulfilment,
      paymentMethod: input.paymentMethod,
      customerName: trimmedName,
      customerPhone: phoneDigits,
      deliveryAddress:
        input.fulfilment === 'delivery' ? input.deliveryAddress?.trim() : undefined,
      note: input.note?.trim() || undefined,
      items: orderItems,
      subtotal,
      deliveryFee,
      total,
      createdAt: now,
      updatedAt: now,
      statusHistory: [
        {
          status: 'new',
          at: now,
          by: 'Customer',
          note:
            input.fulfilment === 'pickup'
              ? 'Order placed for store pickup (stock reserved)'
              : 'Order placed for home delivery (stock reserved)',
        },
      ],
    };

    const updatedDb: StoreDatabase = {
      ...db,
      orders: [order, ...db.orders],
      nextOrderSeq: db.nextOrderSeq + 1,
    };

    return { db: saveDb(updatedDb), order };
  },

  updateOrderStatus(input: {
    orderId: string;
    nextStatus: OrderStatus;
    user: string;
    note?: string;
  }): { db: StoreDatabase; order: CustomerOrder } {
    const db = ensureDb();
    const orderIdx = db.orders.findIndex((o) => o.id === input.orderId);
    if (orderIdx === -1) throw new Error('Order not found.');
    const order = db.orders[orderIdx];
    if (order.status === 'completed' || order.status === 'cancelled') {
      throw new Error(`Order ${order.orderNo} is already ${order.status}.`);
    }
    if (order.status === input.nextStatus) {
      return { db, order };
    }

    const now = new Date().toISOString();
    let nextVariants = db.variants;
    let nextMovements = db.movements;

    // Completing an order converts the reservation into an actual sale & reduces stock
    if (input.nextStatus === 'completed') {
      const variantsMap = new Map(db.variants.map((v) => [v.id, { ...v }]));
      const createdMovements: StockMovement[] = [];

      for (const item of order.items) {
        const variant = variantsMap.get(item.variantId);
        if (!variant) {
          throw new Error(
            `Variant ${item.sku} no longer exists. Cancel or adjust this order instead.`
          );
        }
        if (variant.quantity - item.quantity < 0) {
          throw new Error(
            `Not enough physical stock for ${item.productName} (${item.variantLabel}). In stock: ${variant.quantity}, needed: ${item.quantity}.`
          );
        }
        variant.quantity -= item.quantity;

        createdMovements.push({
          id: makeId('mov'),
          type: 'sale',
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          category: item.category,
          sku: item.sku,
          variantLabel: item.variantLabel,
          quantityChange: -item.quantity,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discountAmount: 0,
          referenceNo: order.orderNo,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          paymentMethod: 'Cash',
          date: now,
          user: input.user,
          note:
            order.fulfilment === 'pickup'
              ? 'Online order completed (Pay on pickup)'
              : 'Online order completed (Cash on delivery)',
        });
      }

      nextVariants = Array.from(variantsMap.values());
      nextMovements = [...createdMovements, ...db.movements].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    }

    const updatedOrder: CustomerOrder = {
      ...order,
      status: input.nextStatus,
      updatedAt: now,
      statusHistory: [
        ...order.statusHistory,
        {
          status: input.nextStatus,
          at: now,
          by: input.user,
          note:
            input.note?.trim() ||
            (input.nextStatus === 'cancelled'
              ? 'Cancelled — reserved stock released'
              : input.nextStatus === 'completed'
              ? 'Completed — sale recorded & stock reduced'
              : undefined),
        },
      ],
    };

    const nextOrders = [...db.orders];
    nextOrders[orderIdx] = updatedOrder;

    const updatedDb: StoreDatabase = {
      ...db,
      variants: nextVariants,
      movements: nextMovements,
      orders: nextOrders,
    };

    return { db: saveDb(updatedDb), order: updatedOrder };
  },

  findOrderForTracking(orderNo: string, phone: string): CustomerOrder | null {
    const db = ensureDb();
    const targetNo = orderNo.trim().toUpperCase();
    const targetPhone = normalizePhone(phone);
    if (!targetNo || targetPhone.length < 10) return null;
    return (
      db.orders.find(
        (o) =>
          o.orderNo.toUpperCase() === targetNo &&
          normalizePhone(o.customerPhone) === targetPhone
      ) ?? null
    );
  },

  getOrdersByPhone(phone: string): CustomerOrder[] {
    const db = ensureDb();
    const targetPhone = normalizePhone(phone);
    if (targetPhone.length < 10) return [];
    return db.orders
      .filter((o) => normalizePhone(o.customerPhone) === targetPhone)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
};
