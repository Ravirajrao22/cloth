import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  PackagePlus,
  History,
  SlidersHorizontal,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import type { MovementType, Variant } from '../types/inventory';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Input, Select, Textarea } from '../components/ui/Field';
import { EmptyState } from '../components/ui/EmptyState';
import { ProductThumb } from '../components/ui/ProductThumb';
import {
  formatDateTime,
  formatINR,
  formatNumber,
  getMovementTypeLabel,
  getMovementTypeTone,
  getStatusLabel,
  getStatusTone,
  getVariantStatus,
} from '../utils/format';
import { sortSizes } from '../utils/sku';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { db, productsWithVariants, deleteProduct, recordAdjustment, getReservedStock } = useStore();
  const toast = useToast();

  const product = useMemo(
    () => productsWithVariants.find((p) => p.id === id),
    [productsWithVariants, id]
  );

  const [historyFilter, setHistoryFilter] = useState<'all' | MovementType>('all');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Adjustment modal state
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [adjustType, setAdjustType] = useState<'return' | 'damage' | 'correction'>('return');
  const [adjustQty, setAdjustQty] = useState('1');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustError, setAdjustError] = useState('');
  const [confirmCorrectionOpen, setConfirmCorrectionOpen] = useState(false);

  const productMovements = useMemo(() => {
    if (!id) return [];
    return db.movements
      .filter((m) => m.productId === id)
      .filter((m) => historyFilter === 'all' || m.type === historyFilter);
  }, [db.movements, id, historyFilter]);

  const { sizes, colours, matrix } = useMemo(() => {
    if (!product) {
      return {
        sizes: [] as string[],
        colours: [] as string[],
        matrix: new Map<string, Variant>(),
      };
    }
    const szSet = new Set<string>();
    const colSet = new Set<string>();
    const map = new Map<string, Variant>();
    for (const v of product.variants) {
      szSet.add(v.size);
      colSet.add(v.colour);
      map.set(`${v.size}__${v.colour}`, v);
    }
    return {
      sizes: sortSizes(Array.from(szSet)),
      colours: Array.from(colSet).sort((a, b) => a.localeCompare(b)),
      matrix: map,
    };
  }, [product]);

  if (!product) {
    return (
      <Card>
        <EmptyState
          icon={History}
          title="Product not found"
          description="This product may have been removed."
          actionLabel="Back to products"
          onAction={() => navigate('/admin/products')}
        />
      </Card>
    );
  }

  const margin = product.sellingPrice - product.purchasePrice;
  const marginPct =
    product.sellingPrice > 0 ? Math.round((margin / product.sellingPrice) * 100) : 0;
  const stockValueCost = product.totalQuantity * product.purchasePrice;

  const openAdjustModal = (variant: Variant) => {
    setSelectedVariant(variant);
    setAdjustType('return');
    setAdjustQty('1');
    setAdjustNote('');
    setAdjustError('');
  };

  const handleAdjustTypeChange = (nextType: 'return' | 'damage' | 'correction') => {
    setAdjustType(nextType);
    setAdjustError('');
    if (selectedVariant) {
      setAdjustQty(nextType === 'correction' ? String(selectedVariant.quantity) : '1');
    }
  };

  const applyAdjustment = () => {
    if (!selectedVariant) return;
    try {
      recordAdjustment({
        variantId: selectedVariant.id,
        type: adjustType,
        quantity: Number(adjustQty),
        note: adjustNote,
      });
      toast.success(
        `${getMovementTypeLabel(adjustType)} saved for ${selectedVariant.size} / ${selectedVariant.colour}.`
      );
      setSelectedVariant(null);
      setConfirmCorrectionOpen(false);
    } catch (err) {
      setAdjustError(err instanceof Error ? err.message : 'Could not update stock.');
    }
  };

  const handleSubmitAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVariant) return;
    setAdjustError('');

    const qtyNum = Math.floor(Number(adjustQty));
    if (!adjustNote.trim()) {
      setAdjustError('Please enter a short note explaining this stock change.');
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      setAdjustError('Enter a valid whole number (0 or higher).');
      return;
    }
    if (adjustType !== 'correction' && qtyNum <= 0) {
      setAdjustError('Quantity must be at least 1.');
      return;
    }
    if (adjustType === 'damage' && qtyNum > selectedVariant.quantity) {
      setAdjustError(`Only ${selectedVariant.quantity} pieces in stock. Stock cannot go below 0.`);
      return;
    }
    if (adjustType === 'correction') {
      if (qtyNum === selectedVariant.quantity) {
        setAdjustError('New count is the same as current stock.');
        return;
      }
      setConfirmCorrectionOpen(true);
      return;
    }
    applyAdjustment();
  };

  const handleDeleteProduct = () => {
    deleteProduct(product.id);
    toast.success(`Deleted "${product.name}". Past sales history is preserved.`);
    navigate('/admin/products');
  };

  return (
    <div>
      <PageHeader
        title={product.name}
        subtitle={`${product.category} · ${product.brand} · ${product.fabric}`}
        backLink={
          <Link
            to="/admin/products"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6F6862] hover:text-[#221F1D]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to products
          </Link>
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => navigate(`/admin/products/${product.id}/edit`)}
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
            <Button
              variant="secondary"
              className="text-[#B42318] hover:bg-[#FDF0EF] hover:border-[#F0C6C3]"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
            <Button
              variant="primary"
              onClick={() => navigate(`/admin/stock-in?productId=${product.id}`)}
            >
              <PackagePlus className="h-4 w-4" />
              Add stock
            </Button>
          </>
        }
      />

      {/* Product overview */}
      <Card className="mb-5">
        <div className="flex flex-col md:flex-row gap-5">
          <ProductThumb name={product.name} category={product.category} size="lg" />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge tone={getStatusTone(product.status)} label={getStatusLabel(product.status)} />
              <span className="text-sm text-[#5F6B76]">
                Supplier:{' '}
                <Link
                  to="/admin/suppliers"
                  className="font-medium text-[#A94F32] hover:underline"
                >
                  {product.supplierName}
                </Link>
              </span>
            </div>
            {product.description && (
              <p className="text-[15px] text-[#5F6B76] mb-4 max-w-2xl">
                {product.description}
              </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#E3E5E8]">
              <div>
                <div className="text-xs font-medium text-[#5F6B76] uppercase tracking-wide">
                  Total stock
                </div>
                <div className="mt-0.5 text-xl font-semibold text-[#1F2933] tabular-nums">
                  {formatNumber(product.totalQuantity)} pcs
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#5F6B76] uppercase tracking-wide">
                  Cost price
                </div>
                <div className="mt-0.5 text-xl font-semibold text-[#1F2933] tabular-nums">
                  {formatINR(product.purchasePrice)}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#5F6B76] uppercase tracking-wide">
                  Selling price
                </div>
                <div className="mt-0.5 text-xl font-semibold text-[#1F2933] tabular-nums">
                  {formatINR(product.sellingPrice)}
                </div>
                <div className="text-xs text-[#5F6B76] tabular-nums">
                  Margin: {formatINR(margin)} ({marginPct}%)
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#5F6B76] uppercase tracking-wide">
                  Stock value (cost)
                </div>
                <div className="mt-0.5 text-xl font-semibold text-[#1F2933] tabular-nums">
                  {formatINR(stockValueCost)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Size × Colour Matrix */}
      <Card padding="none" className="mb-5">
        <div className="px-5 py-4 border-b border-[#E3E5E8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1F2933]">
              Stock by size & colour
            </h2>
            <p className="text-sm text-[#5F6B76]">
              Click any cell to record a return, damage or stock count correction.
            </p>
          </div>
          <span className="text-xs text-[#5F6B76]">
            {product.variants.length} {product.variants.length === 1 ? 'variant' : 'variants'}
          </span>
        </div>

        <div className="overflow-x-auto p-4">
          <table className="w-full border-collapse min-w-[420px]">
            <thead>
              <tr>
                <th className="text-left text-xs font-semibold uppercase tracking-wide text-[#5F6B76] pb-3 pr-3 w-28">
                  Size \ Colour
                </th>
                {colours.map((col) => (
                  <th
                    key={col}
                    className="text-left text-xs font-semibold uppercase tracking-wide text-[#5F6B76] pb-3 px-2"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sizes.map((sz) => (
                <tr key={sz}>
                  <td className="py-2 pr-3 font-semibold text-[15px] text-[#1F2933] align-middle">
                    {sz}
                  </td>
                  {colours.map((col) => {
                    const v = matrix.get(`${sz}__${col}`);
                    if (!v) {
                      return (
                        <td key={col} className="p-1.5">
                          <div className="rounded-md border border-dashed border-[#E3E5E8] bg-[#FAFAF8] p-3 text-xs text-[#8A94A0] text-center">
                            —
                          </div>
                        </td>
                      );
                    }
                    const status = getVariantStatus(v);
                    const cellTone =
                      status === 'out_of_stock'
                        ? 'bg-[#FDF0EF] border-[#F0C6C3] hover:border-[#B42318]'
                        : status === 'low_stock'
                        ? 'bg-[#FDF6E7] border-[#EED7A1] hover:border-[#9A6700]'
                        : 'bg-white border-[#E3E5E8] hover:border-[#2F4B66]';

                    return (
                      <td key={col} className="p-1.5 align-top">
                        <button
                          type="button"
                          onClick={() => openAdjustModal(v)}
                          className={`w-full text-left rounded-md border p-3 transition-colors cursor-pointer ${cellTone}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xl font-semibold text-[#1F2933] tabular-nums leading-none">
                              {v.quantity}
                            </span>
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[#5F6B76] shrink-0" />
                          </div>
                          <div className="mt-1.5">
                            <Badge tone={getStatusTone(status)} label={getStatusLabel(status)} />
                          </div>
                          <div className="mt-1.5 text-[11px] text-[#5F6B76] tabular-nums truncate">
                            {v.sku}
                          </div>
                          <div className="text-[11px] text-[#5F6B76] tabular-nums">
                            Low limit: {v.lowStockLimit}
                            {getReservedStock(v.id) > 0 && (
                              <span className="ml-1.5 text-[#A94F32] font-semibold">
                                · {getReservedStock(v.id)} reserved
                              </span>
                            )}
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Movement History */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-[#E3E5E8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1F2933]">Movement history</h2>
            <p className="text-sm text-[#5F6B76]">
              Every stock change for this item is recorded here.
            </p>
          </div>
          <select
            aria-label="Filter movement history by type"
            value={historyFilter}
            onChange={(e) => setHistoryFilter(e.target.value as 'all' | MovementType)}
            className="min-h-[38px] rounded-md border border-[#E3E5E8] bg-white px-3 text-sm text-[#1F2933] focus:border-[#2F4B66]"
          >
            <option value="all">All movements</option>
            <option value="purchase">Stock in</option>
            <option value="sale">Sales</option>
            <option value="return">Returns</option>
            <option value="damage">Damage</option>
            <option value="correction">Corrections</option>
          </select>
        </div>

        {productMovements.length === 0 ? (
          <EmptyState
            icon={History}
            title="No movements yet"
            description="Stock deliveries, sales and adjustments for this product will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3E5E8] bg-[#FAFAF8] text-xs font-semibold uppercase tracking-wide text-[#5F6B76]">
                  <th className="py-2.5 pl-5 pr-3">Date</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Variant</th>
                  <th className="py-2.5 px-3 text-right">Change</th>
                  <th className="py-2.5 px-3 hidden md:table-cell text-right">Unit price</th>
                  <th className="py-2.5 px-3 hidden sm:table-cell">Staff</th>
                  <th className="py-2.5 pl-3 pr-5">Note / Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E5E8] text-sm">
                {productMovements.slice(0, 50).map((m) => (
                  <tr key={m.id} className="hover:bg-[#FAFAF8]">
                    <td className="py-2.5 pl-5 pr-3 text-[#5F6B76] whitespace-nowrap tabular-nums">
                      {formatDateTime(m.date)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <Badge
                        tone={getMovementTypeTone(m.type)}
                        label={getMovementTypeLabel(m.type)}
                      />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="text-[#1F2933] font-medium">{m.variantLabel}</div>
                      <div className="text-xs text-[#5F6B76] tabular-nums">{m.sku}</div>
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                        m.quantityChange >= 0 ? 'text-[#2E7D5B]' : 'text-[#B42318]'
                      }`}
                    >
                      {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </td>
                    <td className="py-2.5 px-3 hidden md:table-cell text-right text-[#5F6B76] tabular-nums whitespace-nowrap">
                      {formatINR(m.unitPrice)}
                    </td>
                    <td className="py-2.5 px-3 hidden sm:table-cell text-[#5F6B76] whitespace-nowrap">
                      {m.user}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-[#1F2933] max-w-xs">
                      <span className="block truncate" title={m.note}>
                        {m.referenceNo && (
                          <span className="text-xs font-medium text-[#2F4B66] mr-1.5 tabular-nums">
                            {m.referenceNo}
                          </span>
                        )}
                        {m.note}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(selectedVariant)}
        onClose={() => setSelectedVariant(null)}
        title="Adjust variant stock"
        description={
          selectedVariant
            ? `${product.name} — ${selectedVariant.size} / ${selectedVariant.colour} (${selectedVariant.sku})`
            : ''
        }
        size="md"
      >
        {selectedVariant && (
          <form onSubmit={handleSubmitAdjustment} className="space-y-4">
            <div className="rounded-md bg-[#F7F7F5] border border-[#E3E5E8] px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-[#5F6B76]">Current stock in shop</span>
              <span className="text-lg font-semibold text-[#1F2933] tabular-nums">
                {selectedVariant.quantity} pcs
              </span>
            </div>

            <Select
              label="Reason for change"
              id="adjust-type"
              value={adjustType}
              onChange={(e) =>
                handleAdjustTypeChange(e.target.value as 'return' | 'damage' | 'correction')
              }
            >
              <option value="return">Customer return (adds stock)</option>
              <option value="damage">Damaged item (reduces stock)</option>
              <option value="correction">Stock count correction (set exact count)</option>
            </Select>

            <Input
              label={
                adjustType === 'correction'
                  ? 'Actual counted quantity'
                  : adjustType === 'return'
                  ? 'Quantity returned'
                  : 'Quantity damaged'
              }
              id="adjust-qty"
              type="number"
              min={adjustType === 'correction' ? 0 : 1}
              max={adjustType === 'damage' ? selectedVariant.quantity : undefined}
              value={adjustQty}
              onChange={(e) => {
                setAdjustQty(e.target.value);
                setAdjustError('');
              }}
              hint={
                adjustType === 'correction'
                  ? `Difference will be ${
                      (Math.floor(Number(adjustQty) || 0) - selectedVariant.quantity) >= 0
                        ? '+'
                        : ''
                    }${Math.floor(Number(adjustQty) || 0) - selectedVariant.quantity} pcs`
                  : adjustType === 'damage'
                  ? `Stock after change: ${Math.max(
                      0,
                      selectedVariant.quantity - Math.floor(Number(adjustQty) || 0)
                    )} pcs`
                  : `Stock after change: ${
                      selectedVariant.quantity + Math.floor(Number(adjustQty) || 0)
                    } pcs`
              }
              className="tabular-nums"
              required
            />

            <Textarea
              label="Note"
              id="adjust-note"
              value={adjustNote}
              onChange={(e) => {
                setAdjustNote(e.target.value);
                setAdjustError('');
              }}
              placeholder={
                adjustType === 'return'
                  ? 'e.g., Size exchange, tags intact'
                  : adjustType === 'damage'
                  ? 'e.g., Torn sleeve found on rack'
                  : 'e.g., Recounted shelf during evening check'
              }
              required
            />

            {adjustError && (
              <div className="rounded-md bg-[#FDF0EF] border border-[#F0C6C3] px-3 py-2 text-sm text-[#B42318]">
                {adjustError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E3E5E8]">
              <button
                type="button"
                className="text-sm font-medium text-[#2F4B66] hover:underline cursor-pointer"
                onClick={() => {
                  const vid = selectedVariant.id;
                  setSelectedVariant(null);
                  navigate(`/admin/stock-in?variantId=${vid}`);
                }}
              >
                Receiving supplier stock? Go to Stock in →
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <Button variant="secondary" onClick={() => setSelectedVariant(null)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit">
                  {adjustType === 'correction' ? 'Review correction' : 'Save stock change'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Stock Correction */}
      <ConfirmDialog
        open={confirmCorrectionOpen}
        onClose={() => setConfirmCorrectionOpen(false)}
        onConfirm={applyAdjustment}
        title="Confirm stock correction"
        tone="primary"
        confirmLabel="Yes, update stock"
        message={
          selectedVariant ? (
            <p>
              Change stock for{' '}
              <strong>
                {selectedVariant.size} / {selectedVariant.colour}
              </strong>{' '}
              from <strong className="tabular-nums">{selectedVariant.quantity}</strong> to{' '}
              <strong className="tabular-nums">{Math.floor(Number(adjustQty) || 0)}</strong>{' '}
              pieces? This will be saved in movement history.
            </p>
          ) : null
        }
      />

      {/* Confirm Delete Product */}
      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteProduct}
        title="Delete this product?"
        confirmLabel="Delete product"
        tone="danger"
        message={
          <p>
            Are you sure you want to delete <strong>{product.name}</strong> and its{' '}
            {product.variants.length} variants? Past sales and stock history will stay in your
            reports.
          </p>
        }
      />
    </div>
  );
};
