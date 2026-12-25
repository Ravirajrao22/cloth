import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  PackagePlus,
  Search,
  Plus,
  Trash2,
  Truck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Select } from '../components/ui/Field';
import { EmptyState } from '../components/ui/EmptyState';
import {
  formatDate,
  formatINR,
  formatNumber,
  getStatusLabel,
  getStatusTone,
  getVariantStatus,
  toLocalDateInputValue,
} from '../utils/format';

interface DeliveryLine {
  variantId: string;
  productId: string;
  productName: string;
  variantLabel: string;
  sku: string;
  currentStock: number;
  quantity: number;
  unitCost: number;
}

export const StockInPage: React.FC = () => {
  const { db, productsWithVariants, recordStockIn } = useStore();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [supplierId, setSupplierId] = useState(db.suppliers[0]?.id ?? '');
  const [date, setDate] = useState(toLocalDateInputValue());
  const [referenceNo, setReferenceNo] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<DeliveryLine[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [formError, setFormError] = useState('');
  const [expandedRef, setExpandedRef] = useState<string | null>(null);

  const flatVariants = useMemo(() => {
    const out: Array<{
      variantId: string;
      productId: string;
      productName: string;
      brand: string;
      category: string;
      supplierId: string;
      size: string;
      colour: string;
      sku: string;
      quantity: number;
      lowStockLimit: number;
      purchasePrice: number;
    }> = [];
    for (const p of productsWithVariants) {
      for (const v of p.variants) {
        out.push({
          variantId: v.id,
          productId: p.id,
          productName: p.name,
          brand: p.brand,
          category: p.category,
          supplierId: p.supplierId,
          size: v.size,
          colour: v.colour,
          sku: v.sku,
          quantity: v.quantity,
          lowStockLimit: v.lowStockLimit,
          purchasePrice: p.purchasePrice,
        });
      }
    }
    return out;
  }, [productsWithVariants]);

  // Pre-populate if arriving from product detail page
  useEffect(() => {
    const paramVariantId = searchParams.get('variantId');
    const paramProductId = searchParams.get('productId');

    if (paramVariantId) {
      const match = flatVariants.find((v) => v.variantId === paramVariantId);
      if (match) {
        setSupplierId(match.supplierId);
        setLines((prev) =>
          prev.some((l) => l.variantId === match.variantId)
            ? prev
            : [
                ...prev,
                {
                  variantId: match.variantId,
                  productId: match.productId,
                  productName: match.productName,
                  variantLabel: `${match.size} / ${match.colour}`,
                  sku: match.sku,
                  currentStock: match.quantity,
                  quantity: 5,
                  unitCost: match.purchasePrice,
                },
              ]
        );
      }
    } else if (paramProductId) {
      const matches = flatVariants.filter((v) => v.productId === paramProductId);
      if (matches.length > 0) {
        setSupplierId(matches[0].supplierId);
        setLines((prev) => {
          const existing = new Set(prev.map((l) => l.variantId));
          const toAdd = matches
            .filter((m) => !existing.has(m.variantId))
            .slice(0, 6)
            .map((m) => ({
              variantId: m.variantId,
              productId: m.productId,
              productName: m.productName,
              variantLabel: `${m.size} / ${m.colour}`,
              sku: m.sku,
              currentStock: m.quantity,
              quantity: Math.max(1, m.quantity <= m.lowStockLimit ? 6 : 2),
              unitCost: m.purchasePrice,
            }));
          return [...prev, ...toAdd];
        });
      }
    }
  }, [searchParams, flatVariants]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = flatVariants.filter((v) => {
      if (!q) return v.quantity <= v.lowStockLimit; // Helpful default: show low/out items first!
      return (
        v.productName.toLowerCase().includes(q) ||
        v.sku.toLowerCase().includes(q) ||
        v.brand.toLowerCase().includes(q) ||
        v.colour.toLowerCase().includes(q) ||
        v.size.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
      );
    });
    return list.slice(0, 12);
  }, [flatVariants, searchQuery]);

  const addLine = (v: (typeof flatVariants)[number]) => {
    setFormError('');
    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.variantId === v.variantId);
      if (existingIdx !== -1) {
        return prev.map((l, i) =>
          i === existingIdx ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          variantId: v.variantId,
          productId: v.productId,
          productName: v.productName,
          variantLabel: `${v.size} / ${v.colour}`,
          sku: v.sku,
          currentStock: v.quantity,
          quantity: 5,
          unitCost: v.purchasePrice,
        },
      ];
    });
  };

  const updateLine = (variantId: string, patch: Partial<DeliveryLine>) => {
    setLines((prev) =>
      prev.map((l) => (l.variantId === variantId ? { ...l, ...patch } : l))
    );
  };

  const removeLine = (variantId: string) => {
    setLines((prev) => prev.filter((l) => l.variantId !== variantId));
  };

  const totalUnits = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  const totalCost = lines.reduce(
    (sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0),
    0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!supplierId) {
      setFormError('Please select a supplier.');
      return;
    }
    if (lines.length === 0) {
      setFormError('Add at least one item to this delivery.');
      return;
    }
    const invalidLine = lines.find((l) => !Number.isFinite(l.quantity) || l.quantity <= 0);
    if (invalidLine) {
      setFormError(`Quantity for ${invalidLine.productName} must be at least 1.`);
      return;
    }

    try {
      const result = recordStockIn({
        supplierId,
        date,
        referenceNo,
        note,
        items: lines.map((l) => ({
          variantId: l.variantId,
          quantity: Math.floor(l.quantity),
          unitCost: Math.max(0, Number(l.unitCost) || 0),
        })),
      });
      toast.success(
        `Saved delivery ${result.referenceNo}: ${formatNumber(result.totalUnits)} pieces added to stock.`
      );
      setLines([]);
      setReferenceNo('');
      setNote('');
      setSearchQuery('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save delivery.');
    }
  };

  // Group recent purchase movements by referenceNo
  const recentDeliveries = useMemo(() => {
    const supplierMap = new Map(db.suppliers.map((s) => [s.id, s.name]));
    const groups = new Map<
      string,
      {
        ref: string;
        date: string;
        supplierName: string;
        user: string;
        note: string;
        totalUnits: number;
        totalValue: number;
        items: typeof db.movements;
      }
    >();

    for (const m of db.movements) {
      if (m.type !== 'purchase') continue;
      const key = m.referenceNo || m.id;
      const existing = groups.get(key);
      const val = m.quantity * m.unitPrice;
      if (existing) {
        existing.totalUnits += m.quantity;
        existing.totalValue += val;
        existing.items.push(m);
      } else {
        groups.set(key, {
          ref: key,
          date: m.date,
          supplierName: (m.supplierId && supplierMap.get(m.supplierId)) || 'Direct entry',
          user: m.user,
          note: m.note,
          totalUnits: m.quantity,
          totalValue: val,
          items: [m],
        });
      }
    }
    return Array.from(groups.values())
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10);
  }, [db.movements, db.suppliers]);

  return (
    <div>
      <PageHeader
        title="Stock in"
        subtitle="Record a delivery from a supplier with multiple items at once"
      />

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 items-start">
        {/* Left: Delivery form */}
        <form onSubmit={handleSubmit} className="xl:col-span-3 space-y-5">
          <Card>
            <h2 className="text-base font-semibold text-[#1F2933] mb-4">
              Delivery details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Supplier"
                id="stockin-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
              >
                {db.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </Select>
              <Input
                label="Delivery date"
                id="stockin-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
              <Input
                label="Bill / Challan number"
                id="stockin-ref"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Auto-generated if left blank"
              />
              <Input
                label="Note"
                id="stockin-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Festive restock box 1 & 2"
              />
            </div>
          </Card>

          <Card padding="none">
            <div className="px-5 py-4 border-b border-[#E3E5E8] flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#1F2933]">
                  Items in this delivery
                </h2>
                <p className="text-sm text-[#5F6B76]">
                  Search on the right (or below on mobile) to add items.
                </p>
              </div>
              <span className="text-sm font-medium text-[#5F6B76] tabular-nums">
                {lines.length} {lines.length === 1 ? 'line' : 'lines'}
              </span>
            </div>

            {formError && (
              <div
                role="alert"
                className="mx-5 mt-4 rounded-md bg-[#FDF0EF] border border-[#F0C6C3] px-3.5 py-2.5 text-sm font-medium text-[#B42318]"
              >
                {formError}
              </div>
            )}

            {lines.length === 0 ? (
              <EmptyState
                icon={PackagePlus}
                title="No items added yet"
                description="Choose low-stock items or search any product/SKU to add it to this delivery."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E3E5E8] bg-[#FAFAF8] text-xs font-semibold uppercase tracking-wide text-[#5F6B76]">
                      <th className="py-2.5 pl-5 pr-2">Item</th>
                      <th className="py-2.5 px-2 text-right">In stock</th>
                      <th className="py-2.5 px-2 w-28">Qty added</th>
                      <th className="py-2.5 px-2 w-32">Cost each (₹)</th>
                      <th className="py-2.5 px-2 text-right">Line total</th>
                      <th className="py-2.5 pr-4 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E5E8]">
                    {lines.map((line) => (
                      <tr key={line.variantId}>
                        <td className="py-3 pl-5 pr-2">
                          <div className="font-medium text-[#1F2933]">
                            {line.productName}
                          </div>
                          <div className="text-xs text-[#5F6B76] tabular-nums">
                            {line.variantLabel} · {line.sku}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right text-[#5F6B76] tabular-nums whitespace-nowrap">
                          {line.currentStock}
                        </td>
                        <td className="py-3 px-2">
                          <input
                            type="number"
                            min="1"
                            aria-label={`Quantity for ${line.productName} ${line.variantLabel}`}
                            value={line.quantity}
                            onChange={(e) =>
                              updateLine(line.variantId, {
                                quantity: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                              })
                            }
                            className="w-24 min-h-[38px] rounded-md border border-[#E3E5E8] px-2.5 text-sm font-medium tabular-nums focus:border-[#2F4B66]"
                          />
                        </td>
                        <td className="py-3 px-2">
                          <input
                            type="number"
                            min="0"
                            aria-label={`Cost per piece for ${line.productName}`}
                            value={line.unitCost}
                            onChange={(e) =>
                              updateLine(line.variantId, {
                                unitCost: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-28 min-h-[38px] rounded-md border border-[#E3E5E8] px-2.5 text-sm tabular-nums focus:border-[#2F4B66]"
                          />
                        </td>
                        <td className="py-3 px-2 text-right font-medium text-[#1F2933] tabular-nums whitespace-nowrap">
                          {formatINR(line.quantity * line.unitCost)}
                        </td>
                        <td className="py-3 pr-4 text-right">
                          <button
                            type="button"
                            onClick={() => removeLine(line.variantId)}
                            className="p-1.5 rounded text-[#5F6B76] hover:text-[#B42318] hover:bg-[#FDF0EF] cursor-pointer"
                            aria-label={`Remove ${line.productName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="px-5 py-4 border-t border-[#E3E5E8] bg-[#FAFAF8] rounded-b-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-sm text-[#5F6B76] tabular-nums">
                Total:{' '}
                <strong className="text-[#1F2933]">
                  {formatNumber(totalUnits)} pieces
                </strong>{' '}
                · Cost value:{' '}
                <strong className="text-[#1F2933]">{formatINR(totalCost)}</strong>
              </div>
              <Button variant="primary" size="lg" type="submit">
                <PackagePlus className="h-4 w-4" />
                Save delivery
              </Button>
            </div>
          </Card>
        </form>

        {/* Right: Quick Item Picker */}
        <Card padding="none" className="xl:col-span-2">
          <div className="px-4 py-4 border-b border-[#E3E5E8]">
            <h2 className="text-base font-semibold text-[#1F2933] mb-2">
              Find items to add
            </h2>
            <div className="relative">
              <Search className="h-4 w-4 text-[#8A94A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search product or SKU to add"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, size, colour or SKU..."
                className="w-full min-h-[40px] rounded-md border border-[#E3E5E8] bg-white pl-9 pr-3 text-[15px] placeholder:text-[#8A94A0] focus:border-[#2F4B66]"
              />
            </div>
            {!searchQuery.trim() && (
              <p className="mt-2 text-xs text-[#5F6B76]">
                Showing low & out-of-stock items first. Type above to find any item.
              </p>
            )}
          </div>

          <div className="divide-y divide-[#E3E5E8] max-h-[520px] overflow-y-auto">
            {searchResults.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#5F6B76]">
                No matching items found. Try a different search term.
              </div>
            ) : (
              searchResults.map((v) => {
                const status = getVariantStatus(v);
                const alreadyAdded = lines.some((l) => l.variantId === v.variantId);
                return (
                  <div
                    key={v.variantId}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#FAFAF8]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1F2933] truncate">
                        {v.productName}
                      </div>
                      <div className="text-xs text-[#5F6B76] tabular-nums">
                        {v.size} / {v.colour} · {v.sku}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge tone={getStatusTone(status)} label={`${getStatusLabel(status)} (${v.quantity})`} />
                        <span className="text-xs text-[#5F6B76] tabular-nums">
                          Cost: {formatINR(v.purchasePrice)}
                        </span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant={alreadyAdded ? 'secondary' : 'secondary'}
                      onClick={() => addLine(v)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {alreadyAdded ? '+1' : 'Add'}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Recent Deliveries */}
      <Card padding="none" className="mt-6">
        <div className="px-5 py-4 border-b border-[#E3E5E8] flex items-center gap-2">
          <Truck className="h-4 w-4 text-[#2F4B66]" />
          <h2 className="text-base font-semibold text-[#1F2933]">Recent deliveries</h2>
        </div>

        <div className="divide-y divide-[#E3E5E8]">
          {recentDeliveries.map((d) => {
            const isOpen = expandedRef === d.ref;
            return (
              <div key={d.ref}>
                <button
                  type="button"
                  onClick={() => setExpandedRef(isOpen ? null : d.ref)}
                  className="w-full px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left hover:bg-[#FAFAF8] cursor-pointer"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[15px] text-[#1F2933] tabular-nums">
                        {d.ref}
                      </span>
                      <span className="text-sm text-[#5F6B76]">· {d.supplierName}</span>
                    </div>
                    <div className="text-xs text-[#5F6B76] mt-0.5">
                      {formatDate(d.date)} · Received by {d.user}
                      {d.note ? ` · ${d.note}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 tabular-nums">
                    <div className="text-right">
                      <div className="text-sm font-semibold text-[#1F2933]">
                        {formatNumber(d.totalUnits)} pcs
                      </div>
                      <div className="text-xs text-[#5F6B76]">
                        {formatINR(d.totalValue)}
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-[#5F6B76]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#5F6B76]" />
                    )}
                  </div>
                </button>
                {isOpen && (
                  <div className="bg-[#FAFAF8] px-5 pb-4 pt-1 border-t border-[#E3E5E8]">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr className="text-xs text-[#5F6B76] uppercase border-b border-[#E3E5E8]">
                            <th className="py-2 pr-3">Product</th>
                            <th className="py-2 px-2">Variant</th>
                            <th className="py-2 px-2 text-right">Qty</th>
                            <th className="py-2 pl-2 text-right">Unit cost</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3E5E8]">
                          {d.items.map((item) => (
                            <tr key={item.id}>
                              <td className="py-2 pr-3">
                                <Link
                                  to={`/admin/products/${item.productId}`}
                                  className="text-[#2F4B66] hover:underline font-medium"
                                >
                                  {item.productName}
                                </Link>
                              </td>
                              <td className="py-2 px-2 text-[#5F6B76] tabular-nums">
                                {item.variantLabel} ({item.sku})
                              </td>
                              <td className="py-2 px-2 text-right font-medium text-[#2E7D5B] tabular-nums">
                                +{item.quantity}
                              </td>
                              <td className="py-2 pl-2 text-right text-[#5F6B76] tabular-nums">
                                {formatINR(item.unitPrice)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
