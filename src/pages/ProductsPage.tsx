import React, { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  LayoutGrid,
  List,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Shirt,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORIES, type StockStatus } from '../types/inventory';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { ProductImage } from '../components/ui/ProductImage';
import { Skeleton, useBriefSkeleton } from '../components/ui/Skeleton';
import {
  formatINR,
  formatNumber,
  getStatusLabel,
  getStatusTone,
} from '../utils/format';
import { sortSizes } from '../utils/sku';
import { getColourHex } from '../utils/media';

type SortKey = 'name' | 'category' | 'sellingPrice' | 'totalQuantity' | 'status';
type ViewMode = 'grid' | 'table';

const STATUS_RANK: Record<StockStatus, number> = {
  out_of_stock: 0,
  low_stock: 1,
  in_stock: 2,
};

const PAGE_SIZE_GRID = 12;
const PAGE_SIZE_TABLE = 12;

export const ProductsPage: React.FC = () => {
  const { productsWithVariants } = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const loading = useBriefSkeleton(220);

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all');
  const [sizeFilter, setSizeFilter] = useState(searchParams.get('size') ?? 'all');
  const [colourFilter, setColourFilter] = useState(searchParams.get('colour') ?? 'all');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? 'all');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  // Sync URL params (from global search or dashboard category tiles)
  useEffect(() => {
    setQuery(searchParams.get('q') ?? '');
    setCategory(searchParams.get('category') ?? 'all');
    setStatusFilter(searchParams.get('status') ?? 'all');
  }, [searchParams]);

  const { allSizes, allColours } = useMemo(() => {
    const sizeSet = new Set<string>();
    const colourSet = new Set<string>();
    for (const p of productsWithVariants) {
      for (const v of p.variants) {
        sizeSet.add(v.size);
        colourSet.add(v.colour);
      }
    }
    return {
      allSizes: sortSizes(Array.from(sizeSet)),
      allColours: Array.from(colourSet).sort((a, b) => a.localeCompare(b)),
    };
  }, [productsWithVariants]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return productsWithVariants.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (statusFilter !== 'all') {
        if (statusFilter === 'attention') {
          if (p.status === 'in_stock') return false;
        } else if (p.status !== statusFilter) {
          return false;
        }
      }
      if (sizeFilter !== 'all' && !p.variants.some((v) => v.size === sizeFilter)) {
        return false;
      }
      if (colourFilter !== 'all' && !p.variants.some((v) => v.colour === colourFilter)) {
        return false;
      }
      if (q) {
        const matchesProduct =
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.supplierName.toLowerCase().includes(q);
        const matchesSku = p.variants.some((v) => v.sku.toLowerCase().includes(q));
        if (!matchesProduct && !matchesSku) return false;
      }
      return true;
    });
  }, [productsWithVariants, query, category, sizeFilter, colourFilter, statusFilter]);

  const sortedProducts = useMemo(() => {
    const list = [...filteredProducts];
    const dir = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      switch (sortKey) {
        case 'name':
          return a.name.localeCompare(b.name) * dir;
        case 'category':
          return a.category.localeCompare(b.category) * dir;
        case 'sellingPrice':
          return (a.sellingPrice - b.sellingPrice) * dir;
        case 'totalQuantity':
          return (a.totalQuantity - b.totalQuantity) * dir;
        case 'status':
          return (STATUS_RANK[a.status] - STATUS_RANK[b.status]) * dir;
      }
    });
    return list;
  }, [filteredProducts, sortKey, sortDir]);

  const pageSize = viewMode === 'grid' ? PAGE_SIZE_GRID : PAGE_SIZE_TABLE;
  const totalPages = Math.max(1, Math.ceil(sortedProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = sortedProducts.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, category, sizeFilter, colourFilter, statusFilter, viewMode]);

  const hasFilters =
    query.trim() !== '' ||
    category !== 'all' ||
    sizeFilter !== 'all' ||
    colourFilter !== 'all' ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
    setSizeFilter('all');
    setColourFilter('all');
    setStatusFilter('all');
    setSearchParams({});
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'totalQuantity' || key === 'sellingPrice' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-[#988F87]" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#A94F32]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#A94F32]" />
    );
  };

  const totalVariants = productsWithVariants.reduce((sum, p) => sum + p.variants.length, 0);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-end justify-between">
          <div className="space-y-2">
            <Skeleton className="h-9 w-48 rounded-full" />
            <Skeleton className="h-4 w-72 rounded-full" />
          </div>
          <Skeleton className="h-11 w-36 rounded-full" />
        </div>
        <div className="flex gap-2 overflow-hidden">
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <Skeleton key={k} className="h-10 w-24 rounded-full shrink-0" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
            <Skeleton key={k} className="aspect-[3/4] rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-enter">
      <PageHeader
        title="Products"
        subtitle={`${formatNumber(productsWithVariants.length)} styles · ${formatNumber(
          totalVariants
        )} size & colour variants`}
        actions={
          <Button variant="primary" size="lg" onClick={() => navigate('/admin/products/new')}>
            <Plus className="h-4 w-4" />
            Add product
          </Button>
        }
      />

      {/* Pill Category Rail */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 mb-4">
        {['all', ...CATEGORIES].map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] px-4 rounded-full border text-sm font-medium whitespace-nowrap cursor-pointer transition-all duration-150 ${
                active
                  ? 'bg-[#221F1D] border-[#221F1D] text-white shadow-soft'
                  : 'bg-white border-[#EAE3DA] text-[#6F6862] hover:bg-[#F1E9DF]/60 hover:text-[#221F1D]'
              }`}
            >
              {cat === 'all' ? 'All styles' : cat}
            </button>
          );
        })}
      </div>

      {/* Filter & View Toggle Bar */}
      <div className="mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by size"
            value={sizeFilter}
            onChange={(e) => setSizeFilter(e.target.value)}
            className="min-h-[38px] rounded-full border border-[#E6DBD0] bg-white px-4 text-sm font-medium text-[#221F1D] hover:border-[#D4C6B8] focus:border-[#A94F32] shadow-[0_1px_4px_rgba(34,31,29,0.03)]"
          >
            <option value="all">All sizes</option>
            {allSizes.map((s) => (
              <option key={s} value={s}>
                Size: {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by colour"
            value={colourFilter}
            onChange={(e) => setColourFilter(e.target.value)}
            className="min-h-[38px] rounded-full border border-[#E6DBD0] bg-white px-4 text-sm font-medium text-[#221F1D] hover:border-[#D4C6B8] focus:border-[#A94F32] shadow-[0_1px_4px_rgba(34,31,29,0.03)]"
          >
            <option value="all">All colours</option>
            {allColours.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by stock status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[38px] rounded-full border border-[#E6DBD0] bg-white px-4 text-sm font-medium text-[#221F1D] hover:border-[#D4C6B8] focus:border-[#A94F32] shadow-[0_1px_4px_rgba(34,31,29,0.03)]"
          >
            <option value="all">Any stock status</option>
            <option value="in_stock">In stock</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
            <option value="attention">Needs restocking</option>
          </select>

          <select
            aria-label="Sort products"
            value={`${sortKey}_${sortDir}`}
            onChange={(e) => {
              const [k, d] = e.target.value.split('_') as [SortKey, 'asc' | 'desc'];
              setSortKey(k);
              setSortDir(d);
            }}
            className="min-h-[38px] rounded-full border border-[#E6DBD0] bg-white px-4 text-sm font-medium text-[#221F1D] hover:border-[#D4C6B8] focus:border-[#A94F32] shadow-[0_1px_4px_rgba(34,31,29,0.03)]"
          >
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="sellingPrice_asc">Price: Low to high</option>
            <option value="sellingPrice_desc">Price: High to low</option>
            <option value="totalQuantity_desc">Stock: High to low</option>
            <option value="totalQuantity_asc">Stock: Low to high</option>
            <option value="status_asc">Status: Needs restock first</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-full bg-[#F1E9DF] hover:bg-[#E7DCCE] px-3.5 min-h-[38px] text-xs font-semibold text-[#221F1D] cursor-pointer transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>

        {/* Grid / Table View Toggle */}
        <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
          {query.trim() && (
            <span className="text-sm text-[#6F6862]">
              Results for <strong className="text-[#221F1D]">"{query.trim()}"</strong>
            </span>
          )}
          <div
            className="inline-flex items-center rounded-full bg-white border border-[#EAE3DA] p-1 shadow-[0_1px_4px_rgba(34,31,29,0.03)]"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 min-h-[32px] text-xs font-semibold cursor-pointer transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#F1E9DF] text-[#221F1D]'
                  : 'text-[#6F6862] hover:text-[#221F1D]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 min-h-[32px] text-xs font-semibold cursor-pointer transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#F1E9DF] text-[#221F1D]'
                  : 'text-[#6F6862] hover:text-[#221F1D]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {paginated.length === 0 ? (
        <Card>
          <EmptyState
            icon={Shirt}
            title="No styles match these filters"
            description={
              hasFilters
                ? 'Try clearing a filter or searching with a different keyword.'
                : 'Add your first clothing item to start building your catalog.'
            }
            actionLabel={hasFilters ? 'Clear filters' : 'Add product'}
            onAction={hasFilters ? clearFilters : () => navigate('/admin/products/new')}
          />
        </Card>
      ) : viewMode === 'grid' ? (
        /* IMAGE-LED CARD GRID (Default) */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
          {paginated.map((p) => {
            const uniqueColours = Array.from(new Set(p.variants.map((v) => v.colour)));
            const uniqueSizes = sortSizes(Array.from(new Set(p.variants.map((v) => v.size))));
            return (
              <Link
                key={p.id}
                to={`/admin/products/${p.id}`}
                className="group bg-white border border-[#EAE3DA] rounded-2xl overflow-hidden shadow-soft card-lift flex flex-col"
              >
                <div className="relative">
                  <ProductImage
                    category={p.category}
                    alt={p.name}
                    className="aspect-[3/4] w-full"
                    imgClassName="group-hover:scale-[1.03]"
                    showCategoryFallback
                  />
                  <div className="absolute top-3 left-3">
                    <Badge
                      tone={getStatusTone(p.status)}
                      label={getStatusLabel(p.status)}
                      className="shadow-[0_2px_8px_rgba(34,31,29,0.08)]"
                    />
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6F6862]">
                    {p.brand} · {p.category}
                  </div>
                  <h3 className="mt-1 text-[16px] font-semibold text-[#221F1D] leading-snug line-clamp-1 group-hover:text-[#A94F32] transition-colors">
                    {p.name}
                  </h3>

                  <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
                    <span className="text-[18px] font-bold text-[#221F1D]">
                      {formatINR(p.sellingPrice)}
                    </span>
                    <span className="text-xs font-medium text-[#6F6862]">
                      {formatNumber(p.totalQuantity)} in stock
                    </span>
                  </div>

                  {/* Colour dots */}
                  <div className="mt-3 flex items-center gap-1.5" aria-label={`Colours: ${uniqueColours.join(', ')}`}>
                    {uniqueColours.slice(0, 5).map((col) => (
                      <span
                        key={col}
                        title={col}
                        className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: getColourHex(col) }}
                      />
                    ))}
                    {uniqueColours.length > 5 && (
                      <span className="text-[11px] text-[#6F6862]">
                        +{uniqueColours.length - 5}
                      </span>
                    )}
                  </div>

                  {/* Size chips */}
                  <div className="mt-2.5 flex flex-wrap gap-1 pt-2.5 border-t border-[#F0E9E0]">
                    {uniqueSizes.slice(0, 5).map((sz) => (
                      <span
                        key={sz}
                        className="inline-flex items-center rounded-full bg-[#F1E9DF]/80 px-2 py-0.5 text-[11px] font-medium text-[#5C534C]"
                      >
                        {sz}
                      </span>
                    ))}
                    {uniqueSizes.length > 5 && (
                      <span className="text-[11px] text-[#6F6862] self-center pl-0.5">
                        +{uniqueSizes.length - 5}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        /* COMPACT TABLE VIEW (Toggle) */
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EAE3DA] bg-[#FAF8F5] text-xs font-semibold uppercase tracking-wide text-[#6F6862]">
                  <th className="py-3.5 pl-5 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1.5 hover:text-[#221F1D] cursor-pointer uppercase"
                    >
                      Product {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="py-3.5 px-3 hidden sm:table-cell">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="inline-flex items-center gap-1.5 hover:text-[#221F1D] cursor-pointer uppercase"
                    >
                      Category {renderSortIcon('category')}
                    </button>
                  </th>
                  <th className="py-3.5 px-3 hidden lg:table-cell">Colours</th>
                  <th className="py-3.5 px-3 hidden md:table-cell text-right">Cost</th>
                  <th className="py-3.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('sellingPrice')}
                      className="inline-flex items-center gap-1.5 hover:text-[#221F1D] cursor-pointer uppercase ml-auto"
                    >
                      Price {renderSortIcon('sellingPrice')}
                    </button>
                  </th>
                  <th className="py-3.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('totalQuantity')}
                      className="inline-flex items-center gap-1.5 hover:text-[#221F1D] cursor-pointer uppercase ml-auto"
                    >
                      Stock {renderSortIcon('totalQuantity')}
                    </button>
                  </th>
                  <th className="py-3.5 pl-3 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1.5 hover:text-[#221F1D] cursor-pointer uppercase"
                    >
                      Status {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="py-3.5 pr-5 hidden sm:table-cell text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9E0] text-[15px]">
                {paginated.map((p) => {
                  const uniqueColours = Array.from(new Set(p.variants.map((v) => v.colour)));
                  return (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/admin/products/${p.id}`)}
                      className="hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-3">
                          <ProductImage
                            category={p.category}
                            alt={p.name}
                            className="h-12 w-10 rounded-xl border border-[#EAE3DA] shrink-0"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/admin/products/${p.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-semibold text-[#221F1D] hover:text-[#A94F32] block truncate transition-colors"
                            >
                              {p.name}
                            </Link>
                            <div className="text-xs text-[#6F6862] truncate">
                              {p.brand} · {p.fabric}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 hidden sm:table-cell whitespace-nowrap">
                        <Badge tone="sand" label={p.category} />
                      </td>
                      <td className="py-3 px-3 hidden lg:table-cell">
                        <div className="flex items-center gap-1">
                          {uniqueColours.slice(0, 4).map((col) => (
                            <span
                              key={col}
                              title={col}
                              className="h-3.5 w-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: getColourHex(col) }}
                            />
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-right text-sm text-[#6F6862] tabular-nums">
                        {formatINR(p.purchasePrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[#221F1D] tabular-nums">
                        {formatINR(p.sellingPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[#221F1D] tabular-nums">
                        {formatNumber(p.totalQuantity)}
                      </td>
                      <td className="py-3 pl-3 pr-4 whitespace-nowrap">
                        <Badge
                          tone={getStatusTone(p.status)}
                          label={getStatusLabel(p.status)}
                        />
                      </td>
                      <td
                        className="py-3 pr-5 hidden sm:table-cell text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          to={`/admin/products/${p.id}/edit`}
                          className="text-sm font-semibold text-[#A94F32] hover:underline"
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Pill Pagination */}
      {sortedProducts.length > 0 && (
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
          <div className="text-[#6F6862] tabular-nums">
            Showing{' '}
            <strong className="text-[#221F1D]">{(safePage - 1) * pageSize + 1}</strong>–
            <strong className="text-[#221F1D]">
              {Math.min(safePage * pageSize, sortedProducts.length)}
            </strong>{' '}
            of <strong className="text-[#221F1D]">{sortedProducts.length}</strong> styles
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <span className="px-3 text-sm font-medium text-[#6F6862] tabular-nums">
              Page {safePage} of {totalPages}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
