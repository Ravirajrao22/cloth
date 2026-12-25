import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { CATEGORIES, type SaleReceipt } from '../types/inventory';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { ProductThumb } from '../components/ui/ProductThumb';
import {
  formatDateTime,
  formatINR,
  getStatusLabel,
  getStatusTone,
  getVariantStatus,
} from '../utils/format';

interface CartItem {
  variantId: string;
  productName: string;
  category: string;
  variantLabel: string;
  sku: string;
  unitPrice: number;
  maxStock: number;
  quantity: number;
}

export const SalePage: React.FC = () => {
  const { productsWithVariants, recordSale, activeUser, getAvailableStock, getReservedStock } = useStore();
  const toast = useToast();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Card'>('UPI');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [receipt, setReceipt] = useState<SaleReceipt | null>(null);

  const flatVariants = useMemo(() => {
    const out: Array<{
      variantId: string;
      productId: string;
      productName: string;
      brand: string;
      category: string;
      size: string;
      colour: string;
      sku: string;
      quantity: number;
      lowStockLimit: number;
      sellingPrice: number;
    }> = [];
    for (const p of productsWithVariants) {
      for (const v of p.variants) {
        out.push({
          variantId: v.id,
          productId: p.id,
          productName: p.name,
          brand: p.brand,
          category: p.category,
          size: v.size,
          colour: v.colour,
          sku: v.sku,
          quantity: getAvailableStock(v.id),
          lowStockLimit: v.lowStockLimit,
          sellingPrice: p.sellingPrice,
        });
      }
    }
    return out;
  }, [productsWithVariants, getAvailableStock]);

  // Keep cart maxStock synced if stock updates elsewhere
  const variantStockMap = useMemo(
    () => new Map(flatVariants.map((v) => [v.variantId, v.quantity])),
    [flatVariants]
  );

  const cartQtyMap = useMemo(
    () => new Map(cart.map((c) => [c.variantId, c.quantity])),
    [cart]
  );

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    return flatVariants
      .filter((v) => {
        if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
        if (!q) return v.quantity > 0;
        return (
          v.sku.toLowerCase().includes(q) ||
          v.productName.toLowerCase().includes(q) ||
          v.brand.toLowerCase().includes(q) ||
          v.colour.toLowerCase().includes(q) ||
          v.size.toLowerCase().includes(q) ||
          v.category.toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [flatVariants, query, categoryFilter]);

  const addToCart = useCallback(
    (v: (typeof flatVariants)[number]) => {
      if (v.quantity <= 0) {
        toast.error(`${v.productName} (${v.size} / ${v.colour}) is out of stock.`);
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.variantId === v.variantId);
        if (idx !== -1) {
          const item = prev[idx];
          if (item.quantity >= v.quantity) {
            toast.error(`Only ${v.quantity} pcs available in stock.`);
            return prev;
          }
          return prev.map((c, i) =>
            i === idx ? { ...c, quantity: c.quantity + 1, maxStock: v.quantity } : c
          );
        }
        return [
          ...prev,
          {
            variantId: v.variantId,
            productName: v.productName,
            category: v.category,
            variantLabel: `${v.size} / ${v.colour}`,
            sku: v.sku,
            unitPrice: v.sellingPrice,
            maxStock: v.quantity,
            quantity: 1,
          },
        ];
      });
    },
    [toast]
  );

  const updateCartQty = (variantId: string, nextQty: number) => {
    const available = variantStockMap.get(variantId) ?? 0;
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.variantId !== variantId));
      return;
    }
    if (nextQty > available) {
      toast.error(`Only ${available} pcs available in stock.`);
      return;
    }
    setCart((prev) =>
      prev.map((c) =>
        c.variantId === variantId ? { ...c, quantity: nextQty, maxStock: available } : c
      )
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((c) => c.variantId !== variantId));
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, c) => sum + c.quantity * c.unitPrice, 0),
    [cart]
  );
  const rawDiscountVal = Math.max(0, Number(discountValue) || 0);
  const discountAmount = useMemo(() => {
    if (discountType === 'percent') {
      return Math.min(subtotal, Math.round((subtotal * Math.min(100, rawDiscountVal)) / 100));
    }
    return Math.min(subtotal, Math.round(rawDiscountVal));
  }, [discountType, rawDiscountVal, subtotal]);
  const total = Math.max(0, subtotal - discountAmount);
  const totalPieces = cart.reduce((sum, c) => sum + c.quantity, 0);

  const handleCompleteSale = useCallback(() => {
    if (cart.length === 0) {
      toast.error('Add at least one item to the cart first.');
      searchInputRef.current?.focus();
      return;
    }
    try {
      const generatedReceipt = recordSale({
        items: cart.map((c) => ({
          variantId: c.variantId,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
        })),
        discountType,
        discountValue: rawDiscountVal,
        paymentMethod,
        customerName,
        customerPhone,
      });
      setReceipt(generatedReceipt);
      setCart([]);
      setDiscountValue('');
      setCustomerName('');
      setCustomerPhone('');
      setQuery('');
      toast.success(
        `Sale ${generatedReceipt.receiptNo} complete — ${formatINR(generatedReceipt.total)}`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not complete sale.');
    }
  }, [
    cart,
    discountType,
    rawDiscountVal,
    paymentMethod,
    customerName,
    customerPhone,
    recordSale,
    toast,
  ]);

  // Focus search input on mount + keyboard shortcuts (`/` search, `F2` complete sale)
  useEffect(() => {
    searchInputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (receipt) return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (e.key === '/' && !isInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F2') {
        e.preventDefault();
        handleCompleteSale();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCompleteSale, receipt]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setQuery('');
      return;
    }
    if (e.key === 'Enter' && query.trim() !== '') {
      e.preventDefault();
      const exactSku = flatVariants.find(
        (v) => v.sku.toLowerCase() === query.trim().toLowerCase()
      );
      if (exactSku) {
        addToCart(exactSku);
        setQuery('');
      } else if (filteredResults.length === 1) {
        addToCart(filteredResults[0]);
        setQuery('');
      } else if (filteredResults.length > 1) {
        const firstInStock = filteredResults.find((v) => v.quantity > 0);
        if (firstInStock) {
          addToCart(firstInStock);
          toast.info(`Added ${firstInStock.productName} (${firstInStock.size} / ${firstInStock.colour})`);
        }
      }
    }
  };

  const handleStartNewSale = () => {
    setReceipt(null);
    window.setTimeout(() => searchInputRef.current?.focus(), 60);
  };

  return (
    <div>
      <PageHeader
        title="Sale"
        subtitle={`Billing as ${activeUser.name} · Press / to search, Enter to add SKU, F2 to finish sale`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start no-print">
        {/* Left: Search & Product Picker */}
        <div className="lg:col-span-7 space-y-4">
          <Card padding="sm">
            <div className="relative">
              <label htmlFor="sale-search" className="sr-only">
                Search product by name or SKU
              </label>
              <Search className="h-5 w-5 text-[#8A94A0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                id="sale-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Scan SKU or type product name, size, colour..."
                className="w-full min-h-[46px] rounded-md border border-[#CFD4DA] bg-white pl-11 pr-4 text-[16px] text-[#1F2933] placeholder:text-[#8A94A0] focus:border-[#2F4B66]"
              />
            </div>

            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {['all', ...CATEGORIES].map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[34px] px-3 rounded-md border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#2F4B66] border-[#2F4B66] text-white'
                        : 'bg-white border-[#E3E5E8] text-[#5F6B76] hover:bg-[#F3F4F6] hover:text-[#1F2933]'
                    }`}
                  >
                    {cat === 'all' ? 'All items' : cat}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card padding="none">
            <div className="px-4 py-3 border-b border-[#E3E5E8] flex items-center justify-between text-sm">
              <span className="font-semibold text-[#1F2933]">
                {query.trim() ? 'Matching items' : 'Available items'}
              </span>
              <span className="text-xs text-[#5F6B76] tabular-nums">
                Showing {filteredResults.length}
              </span>
            </div>

            {filteredResults.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No matching items"
                description="Check the SKU spelling or choose a different category."
                actionLabel="Show all items"
                onAction={() => {
                  setQuery('');
                  setCategoryFilter('all');
                }}
              />
            ) : (
              <div className="divide-y divide-[#E3E5E8] max-h-[560px] overflow-y-auto">
                {filteredResults.map((v) => {
                  const status = getVariantStatus(v);
                  const inCart = cartQtyMap.get(v.variantId) ?? 0;
                  const canAdd = v.quantity > inCart;
                  return (
                    <div
                      key={v.variantId}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#FAFAF8]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductThumb name={v.productName} category={v.category} size="sm" />
                        <div className="min-w-0">
                          <div className="text-[15px] font-medium text-[#1F2933] truncate">
                            {v.productName}
                          </div>
                          <div className="text-xs text-[#5F6B76] tabular-nums truncate">
                            {v.size} / {v.colour} · {v.sku}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <Badge
                              tone={getStatusTone(status)}
                              label={`${getStatusLabel(status)} · ${v.quantity} avail`}
                            />
                            {getReservedStock(v.variantId) > 0 && (
                              <span className="text-xs font-medium text-[#A94F32] tabular-nums">
                                ({getReservedStock(v.variantId)} reserved)
                              </span>
                            )}
                            {inCart > 0 && (
                              <span className="text-xs font-medium text-[#2F4B66] tabular-nums">
                                {inCart} in cart
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right font-semibold text-[15px] text-[#1F2933] tabular-nums">
                          {formatINR(v.sellingPrice)}
                        </div>
                        <Button
                          size="sm"
                          variant={canAdd ? 'secondary' : 'ghost'}
                          disabled={!canAdd}
                          onClick={() => addToCart(v)}
                          className={canAdd ? 'border-[#2F4B66] text-[#2F4B66] hover:bg-[#EEF2F6]' : ''}
                        >
                          <Plus className="h-4 w-4" />
                          Add
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Cart & Payment */}
        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <Card padding="none">
            <div className="px-5 py-4 border-b border-[#E3E5E8] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#2F4B66]" />
                <h2 className="text-base font-semibold text-[#1F2933]">
                  Current bill
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-medium text-[#B42318] hover:underline cursor-pointer"
                >
                  Clear cart
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <EmptyState
                icon={ShoppingBag}
                title="Cart is empty"
                description="Search or scan an item on the left to start billing."
              />
            ) : (
              <div className="divide-y divide-[#E3E5E8] max-h-[300px] overflow-y-auto">
                {cart.map((item) => {
                  const available = variantStockMap.get(item.variantId) ?? item.maxStock;
                  return (
                    <div key={item.variantId} className="px-5 py-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#1F2933] leading-snug">
                            {item.productName}
                          </div>
                          <div className="text-xs text-[#5F6B76] tabular-nums">
                            {item.variantLabel} · {formatINR(item.unitPrice)} each
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          className="p-1 text-[#8A94A0] hover:text-[#B42318] cursor-pointer"
                          aria-label={`Remove ${item.productName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-md border border-[#E3E5E8] bg-white">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.variantId, item.quantity - 1)}
                            className="h-9 w-9 flex items-center justify-center text-[#1F2933] hover:bg-[#F3F4F6] rounded-l-md cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <input
                            type="number"
                            min="1"
                            max={available}
                            aria-label={`Quantity for ${item.productName}`}
                            value={item.quantity}
                            onChange={(e) =>
                              updateCartQty(
                                item.variantId,
                                Math.floor(Number(e.target.value) || 1)
                              )
                            }
                            className="h-9 w-12 text-center text-sm font-semibold tabular-nums border-x border-[#E3E5E8]"
                          />
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.variantId, item.quantity + 1)}
                            disabled={item.quantity >= available}
                            className="h-9 w-9 flex items-center justify-center text-[#1F2933] hover:bg-[#F3F4F6] disabled:text-[#C5CBD3] rounded-r-md cursor-pointer disabled:cursor-not-allowed"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="text-[15px] font-semibold text-[#1F2933] tabular-nums">
                          {formatINR(item.quantity * item.unitPrice)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Discount, Customer & Payment */}
            <div className="px-5 py-4 border-t border-[#E3E5E8] space-y-4 bg-[#FAFAF8]">
              {/* Discount */}
              <div>
                <label
                  htmlFor="sale-discount"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#5F6B76] mb-1.5"
                >
                  Discount (optional)
                </label>
                <div className="flex gap-2">
                  <div className="inline-flex rounded-md border border-[#E3E5E8] bg-white overflow-hidden shrink-0">
                    <button
                      type="button"
                      onClick={() => setDiscountType('flat')}
                      className={`px-3 min-h-[38px] text-sm font-medium cursor-pointer ${
                        discountType === 'flat'
                          ? 'bg-[#2F4B66] text-white'
                          : 'text-[#5F6B76] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      ₹
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType('percent')}
                      className={`px-3 min-h-[38px] text-sm font-medium cursor-pointer ${
                        discountType === 'percent'
                          ? 'bg-[#2F4B66] text-white'
                          : 'text-[#5F6B76] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      %
                    </button>
                  </div>
                  <input
                    id="sale-discount"
                    type="number"
                    min="0"
                    max={discountType === 'percent' ? 100 : subtotal || undefined}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    placeholder={discountType === 'percent' ? '0%' : '₹0'}
                    className="flex-1 min-h-[38px] rounded-md border border-[#E3E5E8] bg-white px-3 text-sm tabular-nums focus:border-[#2F4B66]"
                  />
                </div>
              </div>

              {/* Payment method */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-[#5F6B76] mb-1.5">
                  Payment method
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['UPI', 'Cash', 'Card'] as const).map((method) => {
                    const active = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`min-h-[40px] rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2F4B66] border-[#2F4B66] text-white'
                            : 'bg-white border-[#E3E5E8] text-[#1F2933] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        {method}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional customer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  aria-label="Customer name (optional)"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer name (optional)"
                  className="min-h-[38px] rounded-md border border-[#E3E5E8] bg-white px-3 text-sm focus:border-[#2F4B66]"
                />
                <input
                  type="tel"
                  aria-label="Customer phone (optional)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="min-h-[38px] rounded-md border border-[#E3E5E8] bg-white px-3 text-sm tabular-nums focus:border-[#2F4B66]"
                />
              </div>

              {/* Totals */}
              <div className="pt-3 border-t border-[#E3E5E8] space-y-1.5 text-sm">
                <div className="flex justify-between text-[#5F6B76]">
                  <span>Subtotal ({totalPieces} pcs)</span>
                  <span className="tabular-nums">{formatINR(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#2E7D5B]">
                    <span>
                      Discount{' '}
                      {discountType === 'percent' ? `(${rawDiscountVal}%)` : ''}
                    </span>
                    <span className="tabular-nums">−{formatINR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2 border-t border-[#E3E5E8]">
                  <span className="text-base font-semibold text-[#1F2933]">Total</span>
                  <span className="text-2xl font-semibold text-[#1F2933] tabular-nums">
                    {formatINR(total)}
                  </span>
                </div>
              </div>

              <Button
                variant="primary"
                size="lg"
                fullWidth
                disabled={cart.length === 0}
                onClick={handleCompleteSale}
              >
                <CheckCircle2 className="h-5 w-5" />
                Complete sale (F2)
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Receipt Modal (Screen) */}
      <Modal
        open={Boolean(receipt)}
        onClose={handleStartNewSale}
        title="Sale completed"
        description="Stock has been reduced automatically."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print receipt
            </Button>
            <Button variant="primary" onClick={handleStartNewSale}>
              Start new sale
            </Button>
          </>
        }
      >
        {receipt && <ReceiptSheet receipt={receipt} />}
      </Modal>

      {/* Receipt (Print Only) */}
      {receipt && (
        <div className="hidden print-only receipt-print-area">
          <ReceiptSheet receipt={receipt} />
        </div>
      )}
    </div>
  );
};

const ReceiptSheet: React.FC<{ receipt: SaleReceipt }> = ({ receipt }) => (
  <div className="border border-[#E3E5E8] rounded-md p-5 bg-white text-[#1F2933]">
    <div className="text-center pb-3 border-b border-dashed border-[#CFD4DA]">
      <div className="text-lg font-semibold">VastraStock Garments</div>
      <div className="text-xs text-[#5F6B76]">
        MG Road, Main Market · GSTIN: 27AABCV1234F1Z5
      </div>
      <div className="text-xs text-[#5F6B76]">Phone: +91 98200 12345</div>
    </div>

    <div className="py-3 border-b border-dashed border-[#CFD4DA] text-xs space-y-1">
      <div className="flex justify-between">
        <span className="text-[#5F6B76]">Receipt No.</span>
        <span className="font-semibold tabular-nums">{receipt.receiptNo}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-[#5F6B76]">Date</span>
        <span className="tabular-nums">{formatDateTime(receipt.date)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-[#5F6B76]">Customer</span>
        <span>
          {receipt.customerName}
          {receipt.customerPhone ? ` (${receipt.customerPhone})` : ''}
        </span>
      </div>
      <div className="flex justify-between">
        <span className="text-[#5F6B76]">Cashier / Mode</span>
        <span>
          {receipt.cashier} · {receipt.paymentMethod}
        </span>
      </div>
    </div>

    <table className="w-full text-xs my-3 border-collapse">
      <thead>
        <tr className="border-b border-[#E3E5E8] text-[#5F6B76]">
          <th className="py-1.5 text-left font-medium">Item</th>
          <th className="py-1.5 text-center font-medium w-10">Qty</th>
          <th className="py-1.5 text-right font-medium w-20">Rate</th>
          <th className="py-1.5 text-right font-medium w-20">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#F0F1F3]">
        {receipt.lines.map((line, i) => (
          <tr key={`${line.sku}_${i}`}>
            <td className="py-1.5 pr-2">
              <div className="font-medium text-[#1F2933]">{line.productName}</div>
              <div className="text-[11px] text-[#5F6B76] tabular-nums">
                {line.variantLabel}
              </div>
            </td>
            <td className="py-1.5 text-center tabular-nums">{line.quantity}</td>
            <td className="py-1.5 text-right tabular-nums">{formatINR(line.unitPrice)}</td>
            <td className="py-1.5 text-right font-medium tabular-nums">
              {formatINR(line.lineTotal)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>

    <div className="pt-3 border-t border-dashed border-[#CFD4DA] space-y-1 text-sm">
      <div className="flex justify-between text-[#5F6B76]">
        <span>Subtotal</span>
        <span className="tabular-nums">{formatINR(receipt.subtotal)}</span>
      </div>
      {receipt.discountAmount > 0 && (
        <div className="flex justify-between text-[#2E7D5B]">
          <span>
            Discount{' '}
            {receipt.discountType === 'percent' ? `(${receipt.discountValue}%)` : ''}
          </span>
          <span className="tabular-nums">−{formatINR(receipt.discountAmount)}</span>
        </div>
      )}
      <div className="flex justify-between font-semibold text-base pt-1.5 border-t border-[#E3E5E8]">
        <span>Grand total</span>
        <span className="tabular-nums">{formatINR(receipt.total)}</span>
      </div>
    </div>

    <div className="mt-4 text-center text-xs text-[#5F6B76]">
      Thank you for shopping with us! Exchange within 7 days with tags intact.
    </div>
  </div>
);
