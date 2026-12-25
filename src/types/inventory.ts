export type Category =
  | 'Shirts'
  | 'Jeans'
  | 'Kurtas'
  | 'Sarees'
  | 'T-Shirts'
  | 'Trousers'
  | 'Kids'
  | 'Dupattas & Shawls';

export const CATEGORIES: Category[] = [
  'Shirts',
  'Jeans',
  'Kurtas',
  'Sarees',
  'T-Shirts',
  'Trousers',
  'Kids',
  'Dupattas & Shawls',
];

export const COMMON_SIZES = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  '28',
  '30',
  '32',
  '34',
  '36',
  '38',
  '2-3Y',
  '4-5Y',
  '6-7Y',
  '8-9Y',
  'Free Size',
];

export const COMMON_COLOURS = [
  'White',
  'Black',
  'Navy',
  'Sky Blue',
  'Indigo',
  'Grey',
  'Beige',
  'Olive',
  'Maroon',
  'Mustard',
  'Pink',
  'Green',
  'Cream',
  'Red',
  'Brown',
];

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export type MovementType = 'purchase' | 'sale' | 'return' | 'damage' | 'correction';

export type UserRole = 'Owner' | 'Counter Staff';

export interface StaffUser {
  id: string;
  name: string;
  role: UserRole;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  gstNumber: string;
  notes: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  category: Category;
  brand: string;
  fabric: string;
  supplierId: string;
  purchasePrice: number;
  sellingPrice: number;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface Variant {
  id: string;
  productId: string;
  size: string;
  colour: string;
  sku: string;
  quantity: number;
  lowStockLimit: number;
}

export interface StockMovement {
  id: string;
  type: MovementType;
  productId: string;
  variantId: string;
  /** Snapshots so history & reports stay intact if a product is edited or deleted */
  productName: string;
  category: Category;
  sku: string;
  variantLabel: string;
  /** Signed delta applied to variant stock (+ for incoming, - for outgoing) */
  quantityChange: number;
  /** Absolute quantity recorded by user */
  quantity: number;
  /** Unit price at time of movement (cost for purchase, selling for sale) */
  unitPrice: number;
  /** Discount allocated to this line item (for sales) */
  discountAmount?: number;
  supplierId?: string;
  referenceNo?: string;
  customerName?: string;
  customerPhone?: string;
  paymentMethod?: 'Cash' | 'UPI' | 'Card';
  date: string; // ISO string
  user: string;
  note: string;
}

export interface SaleReceiptLine {
  sku: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface SaleReceipt {
  receiptNo: string;
  date: string;
  cashier: string;
  customerName?: string;
  customerPhone?: string;
  paymentMethod: 'Cash' | 'UPI' | 'Card';
  lines: SaleReceiptLine[];
  subtotal: number;
  discountType: 'flat' | 'percent';
  discountValue: number;
  discountAmount: number;
  total: number;
}

export type OrderStatus =
  | 'new'
  | 'accepted'
  | 'packed'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type FulfilmentType = 'pickup' | 'delivery';

export type CustomerPaymentMethod = 'pay_on_pickup' | 'cash_on_delivery';

export interface OrderItem {
  variantId: string;
  productId: string;
  productName: string;
  category: Category;
  sku: string;
  size: string;
  colour: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CustomerOrder {
  id: string;
  orderNo: string;
  status: OrderStatus;
  fulfilment: FulfilmentType;
  paymentMethod: CustomerPaymentMethod;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  note?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt: string;
  updatedAt: string;
  statusHistory: Array<{
    status: OrderStatus;
    at: string;
    by: string;
    note?: string;
  }>;
}

export interface CustomerProfile {
  name: string;
  phone: string;
}

export interface StoreDatabase {
  version: number;
  suppliers: Supplier[];
  products: Product[];
  variants: Variant[];
  movements: StockMovement[];
  orders: CustomerOrder[];
  staff: StaffUser[];
  nextReceiptSeq: number;
  nextDeliverySeq: number;
  nextOrderSeq: number;
}

export interface StockInItemInput {
  variantId: string;
  quantity: number;
  unitCost: number;
}

export interface SaleItemInput {
  variantId: string;
  quantity: number;
  unitPrice: number;
}

export interface ProductWithVariants extends Product {
  variants: Variant[];
  totalQuantity: number;
  status: StockStatus;
  supplierName: string;
}
