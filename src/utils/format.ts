import type { FulfilmentType, OrderStatus, StockStatus, Variant } from '../types/inventory';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-IN');

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return showDecimals ? inrDecimalFormatter.format(safe) : inrFormatter.format(Math.round(safe));
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export function isSameDay(isoA: string, dateB: Date = new Date()): boolean {
  const a = new Date(isoA);
  return (
    a.getFullYear() === dateB.getFullYear() &&
    a.getMonth() === dateB.getMonth() &&
    a.getDate() === dateB.getDate()
  );
}

export function toLocalDateInputValue(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getVariantStatus(variant: Pick<Variant, 'quantity' | 'lowStockLimit'>): StockStatus {
  if (variant.quantity <= 0) return 'out_of_stock';
  if (variant.quantity <= variant.lowStockLimit) return 'low_stock';
  return 'in_stock';
}

export function getProductStatus(variants: Variant[]): StockStatus {
  if (variants.length === 0) return 'out_of_stock';
  const total = variants.reduce((sum, v) => sum + v.quantity, 0);
  if (total <= 0) return 'out_of_stock';
  if (variants.some((v) => v.quantity <= v.lowStockLimit)) return 'low_stock';
  return 'in_stock';
}

export function getStatusLabel(status: StockStatus): string {
  switch (status) {
    case 'in_stock':
      return 'In stock';
    case 'low_stock':
      return 'Low stock';
    case 'out_of_stock':
      return 'Out of stock';
  }
}

export function getStatusTone(status: StockStatus): 'green' | 'amber' | 'red' {
  switch (status) {
    case 'in_stock':
      return 'green';
    case 'low_stock':
      return 'amber';
    case 'out_of_stock':
      return 'red';
  }
}

export function getMovementTypeLabel(type: string): string {
  switch (type) {
    case 'purchase':
      return 'Stock in';
    case 'sale':
      return 'Sale';
    case 'return':
      return 'Return';
    case 'damage':
      return 'Damage';
    case 'correction':
      return 'Correction';
    default:
      return type;
  }
}

export function getMovementTypeTone(
  type: string
): 'green' | 'amber' | 'red' | 'navy' | 'neutral' | 'sand' | 'sage' {
  switch (type) {
    case 'purchase':
      return 'sage';
    case 'sale':
      return 'navy';
    case 'return':
      return 'amber';
    case 'damage':
      return 'red';
    case 'correction':
      return 'sand';
    default:
      return 'neutral';
  }
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Customer Order & Availability Helpers
// ---------------------------------------------------------------------------

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

export function getOrderStatusLabel(status: OrderStatus, fulfilment: FulfilmentType): string {
  switch (status) {
    case 'new':
      return 'New';
    case 'accepted':
      return 'Accepted';
    case 'packed':
      return 'Packed';
    case 'ready':
      return fulfilment === 'pickup' ? 'Ready for pickup' : 'Out for delivery';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
  }
}

export function getOrderStatusTone(
  status: OrderStatus
): 'green' | 'amber' | 'red' | 'neutral' | 'navy' | 'sand' | 'sage' {
  switch (status) {
    case 'new':
      return 'navy';
    case 'accepted':
      return 'amber';
    case 'packed':
      return 'sand';
    case 'ready':
      return 'sage';
    case 'completed':
      return 'green';
    case 'cancelled':
      return 'red';
  }
}

/**
 * Customer-facing availability helper — intentionally never reveals exact stock counts.
 */
export function getCustomerAvailability(
  availableQty: number,
  lowStockLimit = 3
): { status: StockStatus; label: string; tone: 'green' | 'amber' | 'red' } {
  if (availableQty <= 0) {
    return { status: 'out_of_stock', label: 'Out of stock', tone: 'red' };
  }
  if (availableQty <= Math.max(3, lowStockLimit)) {
    return { status: 'low_stock', label: 'Only a few left', tone: 'amber' };
  }
  return { status: 'in_stock', label: 'In stock', tone: 'green' };
}
