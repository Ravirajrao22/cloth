import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Grid3x3 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import {
  CATEGORIES,
  COMMON_COLOURS,
  COMMON_SIZES,
  type Category,
} from '../types/inventory';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Field';
import { generateSku, sortSizes } from '../utils/sku';
import { formatINR } from '../utils/format';

interface DraftVariant {
  id?: string;
  size: string;
  colour: string;
  sku: string;
  initialQuantity: number;
  currentQuantity?: number;
  lowStockLimit: number;
}

const colourDotMap: Record<string, string> = {
  White: '#FFFFFF',
  Black: '#1F2933',
  Navy: '#1E3A5F',
  'Sky Blue': '#7BB0DA',
  Indigo: '#344A7E',
  Grey: '#8B95A1',
  Beige: '#D8C7AE',
  Olive: '#5E6B47',
  Maroon: '#6E2633',
  Mustard: '#C99A2E',
  Pink: '#DFA0B2',
  Green: '#2E7D5B',
  Cream: '#F4ECDC',
  Red: '#B42318',
  Brown: '#734F37',
};

export const ProductFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { db, productsWithVariants, createProduct, updateProduct } = useStore();
  const toast = useToast();

  const existingProduct = useMemo(
    () => (id ? productsWithVariants.find((p) => p.id === id) : undefined),
    [id, productsWithVariants]
  );

  const [name, setName] = useState(existingProduct?.name ?? '');
  const [category, setCategory] = useState<Category>(existingProduct?.category ?? 'Shirts');
  const [brand, setBrand] = useState(existingProduct?.brand ?? '');
  const [fabric, setFabric] = useState(existingProduct?.fabric ?? '');
  const [supplierId, setSupplierId] = useState(
    existingProduct?.supplierId ?? db.suppliers[0]?.id ?? ''
  );
  const [purchasePrice, setPurchasePrice] = useState(
    existingProduct ? String(existingProduct.purchasePrice) : ''
  );
  const [sellingPrice, setSellingPrice] = useState(
    existingProduct ? String(existingProduct.sellingPrice) : ''
  );
  const [description, setDescription] = useState(existingProduct?.description ?? '');

  // Variant matrix builder state
  const [selectedSizes, setSelectedSizes] = useState<string[]>(() =>
    existingProduct
      ? sortSizes(Array.from(new Set(existingProduct.variants.map((v) => v.size))))
      : ['M', 'L', 'XL']
  );
  const [selectedColours, setSelectedColours] = useState<string[]>(() =>
    existingProduct
      ? Array.from(new Set(existingProduct.variants.map((v) => v.colour)))
      : ['White', 'Navy']
  );
  const [customSize, setCustomSize] = useState('');
  const [customColour, setCustomColour] = useState('');
  const [defaultOpeningStock, setDefaultOpeningStock] = useState('5');
  const [defaultLowLimit, setDefaultLowLimit] = useState('3');

  const [variants, setVariants] = useState<DraftVariant[]>(() => {
    if (existingProduct) {
      return existingProduct.variants.map((v) => ({
        id: v.id,
        size: v.size,
        colour: v.colour,
        sku: v.sku,
        initialQuantity: 0,
        currentQuantity: v.quantity,
        lowStockLimit: v.lowStockLimit,
      }));
    }
    return [];
  });

  const [error, setError] = useState('');

  if (isEditing && !existingProduct) {
    return (
      <Card>
        <p className="text-[15px] text-[#5F6B76] mb-3">Product not found.</p>
        <Button onClick={() => navigate('/admin/products')}>Back to products</Button>
      </Card>
    );
  }

  const toggleSize = (sz: string) => {
    setSelectedSizes((prev) =>
      prev.includes(sz) ? prev.filter((s) => s !== sz) : sortSizes([...prev, sz])
    );
  };

  const toggleColour = (col: string) => {
    setSelectedColours((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const addCustomSize = () => {
    const trimmed = customSize.trim();
    if (!trimmed) return;
    if (!selectedSizes.includes(trimmed)) {
      setSelectedSizes((prev) => sortSizes([...prev, trimmed]));
    }
    setCustomSize('');
  };

  const addCustomColour = () => {
    const trimmed = customColour.trim();
    if (!trimmed) return;
    if (!selectedColours.includes(trimmed)) {
      setSelectedColours((prev) => [...prev, trimmed]);
    }
    setCustomColour('');
  };

  const handleGenerateVariants = () => {
    setError('');
    if (selectedSizes.length === 0 || selectedColours.length === 0) {
      setError('Select at least one size and one colour to generate variants.');
      return;
    }

    const otherSkus = new Set(
      db.variants
        .filter((v) => !isEditing || v.productId !== id)
        .map((v) => v.sku.toUpperCase())
    );
    const existingDraftMap = new Map(
      variants.map((v) => [`${v.size}__${v.colour}`, v])
    );

    const openQty = Math.max(0, Math.floor(Number(defaultOpeningStock) || 0));
    const lowLim = Math.max(0, Math.floor(Number(defaultLowLimit) || 0));

    const next: DraftVariant[] = [];
    for (const sz of selectedSizes) {
      for (const col of selectedColours) {
        const key = `${sz}__${col}`;
        const prev = existingDraftMap.get(key);
        if (prev) {
          otherSkus.add(prev.sku.toUpperCase());
          next.push(prev);
        } else {
          const sku = generateSku(category, name || 'ITEM', sz, col, otherSkus);
          otherSkus.add(sku.toUpperCase());
          next.push({
            size: sz,
            colour: col,
            sku,
            initialQuantity: openQty,
            lowStockLimit: lowLim,
          });
        }
      }
    }
    setVariants(next);
    toast.info(`${next.length} size & colour variants ready.`);
  };

  const updateDraftVariant = (index: number, patch: Partial<DraftVariant>) => {
    setVariants((prev) => prev.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  };

  const removeDraftVariant = (index: number) => {
    const target = variants[index];
    if (target?.currentQuantity && target.currentQuantity > 0) {
      toast.error(
        `Cannot remove ${target.size} / ${target.colour} while ${target.currentQuantity} pcs remain in stock.`
      );
      return;
    }
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  const costNum = Number(purchasePrice) || 0;
  const sellNum = Number(sellingPrice) || 0;
  const margin = sellNum - costNum;
  const marginPct = sellNum > 0 ? Math.round((margin / sellNum) * 100) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter a product name.');
      return;
    }
    if (purchasePrice === '' || costNum < 0) {
      setError('Please enter a valid cost price.');
      return;
    }
    if (sellingPrice === '' || sellNum < 0) {
      setError('Please enter a valid selling price.');
      return;
    }
    if (variants.length === 0) {
      setError('Click "Generate variants" to create at least one size and colour option.');
      return;
    }

    try {
      if (isEditing && id) {
        updateProduct({
          id,
          name,
          category,
          brand,
          fabric,
          supplierId,
          purchasePrice: costNum,
          sellingPrice: sellNum,
          description,
          variants: variants.map((v) => ({
            id: v.id,
            size: v.size,
            colour: v.colour,
            sku: v.sku,
            lowStockLimit: v.lowStockLimit,
            initialQuantity: v.id ? undefined : v.initialQuantity,
          })),
        });
        toast.success(`Updated "${name.trim()}".`);
        navigate(`/admin/products/${id}`);
      } else {
        const created = createProduct({
          name,
          category,
          brand,
          fabric,
          supplierId,
          purchasePrice: costNum,
          sellingPrice: sellNum,
          description,
          variants: variants.map((v) => ({
            size: v.size,
            colour: v.colour,
            sku: v.sku,
            initialQuantity: v.initialQuantity,
            lowStockLimit: v.lowStockLimit,
          })),
        });
        toast.success(`Added "${created.name}" with ${variants.length} variants.`);
        navigate(`/admin/products/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save product.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl">
      <PageHeader
        title={isEditing ? 'Edit product' : 'Add product'}
        subtitle={
          isEditing
            ? 'Update product details, prices, low-stock limits or add new size/colour options.'
            : 'Fill in basic details and select sizes and colours to generate SKUs automatically.'
        }
        backLink={
          <Link
            to={isEditing && id ? `/admin/products/${id}` : '/admin/products'}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5F6B76] hover:text-[#1F2933]"
          >
            <ArrowLeft className="h-4 w-4" />
            {isEditing ? 'Back to product' : 'Back to products'}
          </Link>
        }
      />

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg bg-[#FDF0EF] border border-[#F0C6C3] px-4 py-3 text-sm font-medium text-[#B42318]"
        >
          {error}
        </div>
      )}

      {/* Basic Details */}
      <Card className="mb-5">
        <h2 className="text-base font-semibold text-[#1F2933] mb-4">Product details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input
            label="Product name"
            id="prod-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Cotton Mandarin Shirt"
            wrapperClassName="sm:col-span-2"
            required
          />

          <Select
            label="Category"
            id="prod-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>

          <Input
            label="Brand"
            id="prod-brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="e.g., Fabindia, Raymond"
          />

          <Input
            label="Fabric"
            id="prod-fabric"
            value={fabric}
            onChange={(e) => setFabric(e.target.value)}
            placeholder="e.g., 100% Cotton"
          />

          <Select
            label="Supplier"
            id="prod-supplier"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
          >
            {db.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>

          <Input
            label="Purchase price (₹)"
            id="prod-cost"
            type="number"
            min="0"
            value={purchasePrice}
            onChange={(e) => setPurchasePrice(e.target.value)}
            placeholder="0"
            className="tabular-nums"
            required
          />

          <Input
            label="Selling price (₹)"
            id="prod-price"
            type="number"
            min="0"
            value={sellingPrice}
            onChange={(e) => setSellingPrice(e.target.value)}
            placeholder="0"
            className="tabular-nums"
            hint={
              sellNum > 0
                ? `Margin: ${formatINR(margin)} (${marginPct}%)`
                : 'Price charged to customer'
            }
            required
          />

          <div className="sm:col-span-2 lg:col-span-3">
            <Textarea
              label="Short description"
              id="prod-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Fit, occasion or wash care notes (optional)"
            />
          </div>
        </div>
      </Card>

      {/* Variant Generator */}
      <Card className="mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#1F2933]">Sizes & colours</h2>
            <p className="text-sm text-[#5F6B76]">
              Pick all available sizes and colours, then click Generate variants.
            </p>
          </div>
        </div>

        {/* Sizes */}
        <div className="mb-5">
          <div className="text-sm font-medium text-[#1F2933] mb-2">Sizes</div>
          <div className="flex flex-wrap gap-2 mb-2.5">
            {Array.from(new Set([...COMMON_SIZES, ...selectedSizes])).map((sz) => {
              const active = selectedSizes.includes(sz);
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleSize(sz)}
                  className={`min-h-[38px] px-3.5 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2F4B66] border-[#2F4B66] text-white'
                      : 'bg-white border-[#E3E5E8] text-[#1F2933] hover:bg-[#F3F4F6]'
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 max-w-xs">
            <input
              type="text"
              value={customSize}
              onChange={(e) => setCustomSize(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomSize();
                }
              }}
              placeholder="Add custom size (e.g., 40)"
              className="flex-1 min-h-[36px] rounded-md border border-[#E3E5E8] bg-white px-3 text-sm"
            />
            <Button size="sm" variant="secondary" onClick={addCustomSize}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </div>

        {/* Colours */}
        <div className="mb-5">
          <div className="text-sm font-medium text-[#1F2933] mb-2">Colours</div>
          <div className="flex flex-wrap gap-2 mb-2.5">
            {Array.from(new Set([...COMMON_COLOURS, ...selectedColours])).map((col) => {
              const active = selectedColours.includes(col);
              const dot = colourDotMap[col];
              return (
                <button
                  key={col}
                  type="button"
                  onClick={() => toggleColour(col)}
                  className={`inline-flex items-center gap-2 min-h-[38px] px-3.5 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2F4B66] border-[#2F4B66] text-white'
                      : 'bg-white border-[#E3E5E8] text-[#1F2933] hover:bg-[#F3F4F6]'
                  }`}
                >
                  {dot && (
                    <span
                      className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: dot }}
                      aria-hidden="true"
                    />
                  )}
                  {col}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 max-w-xs">
            <input
              type="text"
              value={customColour}
              onChange={(e) => setCustomColour(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomColour();
                }
              }}
              placeholder="Add custom colour (e.g., Teal)"
              className="flex-1 min-h-[36px] rounded-md border border-[#E3E5E8] bg-white px-3 text-sm"
            />
            <Button size="sm" variant="secondary" onClick={addCustomColour}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </div>

        {/* Defaults + Generate Button */}
        <div className="rounded-md bg-[#F7F7F5] border border-[#E3E5E8] p-4 flex flex-col sm:flex-row sm:items-end gap-3">
          <Input
            label={isEditing ? 'Opening stock (new variants)' : 'Default opening stock'}
            id="default-opening"
            type="number"
            min="0"
            value={defaultOpeningStock}
            onChange={(e) => setDefaultOpeningStock(e.target.value)}
            className="tabular-nums"
            wrapperClassName="w-full sm:w-48"
          />
          <Input
            label="Default low-stock limit"
            id="default-low"
            type="number"
            min="0"
            value={defaultLowLimit}
            onChange={(e) => setDefaultLowLimit(e.target.value)}
            className="tabular-nums"
            wrapperClassName="w-full sm:w-48"
          />
          <Button
            variant="secondary"
            onClick={handleGenerateVariants}
            className="sm:ml-auto border-[#2F4B66] text-[#2F4B66] hover:bg-[#EEF2F6]"
          >
            <Grid3x3 className="h-4 w-4" />
            Generate variants ({selectedSizes.length * selectedColours.length})
          </Button>
        </div>

        {/* Variant List */}
        {variants.length > 0 && (
          <div className="mt-5 overflow-x-auto border border-[#E3E5E8] rounded-md">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAFAF8] border-b border-[#E3E5E8] text-xs font-semibold uppercase tracking-wide text-[#5F6B76]">
                  <th className="py-2.5 pl-3 pr-2">Size</th>
                  <th className="py-2.5 px-2">Colour</th>
                  <th className="py-2.5 px-2">SKU</th>
                  <th className="py-2.5 px-2 w-32">
                    {isEditing ? 'Stock / Opening' : 'Opening stock'}
                  </th>
                  <th className="py-2.5 px-2 w-32">Low-stock limit</th>
                  <th className="py-2.5 pr-3 w-12 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E5E8]">
                {variants.map((v, idx) => (
                  <tr key={v.id ?? `${v.size}_${v.colour}`}>
                    <td className="py-2 pl-3 pr-2 font-medium text-[#1F2933] whitespace-nowrap">
                      {v.size}
                    </td>
                    <td className="py-2 px-2 text-[#1F2933] whitespace-nowrap">{v.colour}</td>
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={v.sku}
                        aria-label={`SKU for ${v.size} ${v.colour}`}
                        onChange={(e) =>
                          updateDraftVariant(idx, { sku: e.target.value.toUpperCase() })
                        }
                        className="w-full min-w-[160px] min-h-[34px] rounded border border-[#E3E5E8] px-2 text-xs tabular-nums uppercase focus:border-[#2F4B66]"
                      />
                    </td>
                    <td className="py-2 px-2">
                      {v.id ? (
                        <div className="text-sm text-[#5F6B76] tabular-nums px-2">
                          {v.currentQuantity ?? 0} pcs
                        </div>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          aria-label={`Opening stock for ${v.size} ${v.colour}`}
                          value={v.initialQuantity}
                          onChange={(e) =>
                            updateDraftVariant(idx, {
                              initialQuantity: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            })
                          }
                          className="w-24 min-h-[34px] rounded border border-[#E3E5E8] px-2 text-sm tabular-nums focus:border-[#2F4B66]"
                        />
                      )}
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        aria-label={`Low-stock limit for ${v.size} ${v.colour}`}
                        value={v.lowStockLimit}
                        onChange={(e) =>
                          updateDraftVariant(idx, {
                            lowStockLimit: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          })
                        }
                        className="w-24 min-h-[34px] rounded border border-[#E3E5E8] px-2 text-sm tabular-nums focus:border-[#2F4B66]"
                      />
                    </td>
                    <td className="py-2 pr-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeDraftVariant(idx)}
                        className="p-1.5 rounded text-[#5F6B76] hover:text-[#B42318] hover:bg-[#FDF0EF] cursor-pointer"
                        aria-label={`Remove ${v.size} ${v.colour}`}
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
      </Card>

      {/* Form Footer */}
      <div className="flex flex-wrap items-center justify-end gap-3 pb-8">
        <Button
          variant="secondary"
          onClick={() => navigate(isEditing && id ? `/admin/products/${id}` : '/admin/products')}
        >
          Cancel
        </Button>
        <Button variant="primary" size="lg" type="submit">
          {isEditing ? 'Save changes' : 'Save product'}
        </Button>
      </div>
    </form>
  );
};
