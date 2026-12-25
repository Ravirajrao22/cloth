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
  MovementType,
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

function ensureDb(): StoreDatabase {
  const existing = readDatabase();
  if (existing) return existing;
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

    for (const [variantId, totalReq] of qtyRequested.entries()) {
      const variant = variantsById.get(variantId);
      if (!variant) throw new Error('One of the items in your cart was removed.');
      const product = productsById.get(variant.productId);
      if (variant.quantity - totalReq < 0) {
        throw new Error(
          `Not enough stock for ${product?.name ?? variant.sku} (${variant.size} / ${variant.colour}). Available: ${variant.quantity}, requested: ${totalReq}.`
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
};
