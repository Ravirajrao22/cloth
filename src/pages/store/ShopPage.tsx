import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Shirt, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { CATEGORIES } from '../../types/inventory';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { sortSizes } from '../../utils/sku';
import { StoreProductCard } from './StoreProductCard';

type SortOption = 'popular' | 'newest' | 'price_asc' | 'price_desc';
type PriceRange = 'all' | 'under1000' | '1000to2000' | 'over2000';

export const ShopPage: React.FC = () => {
  const { db, productsWithVariants } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [colourFilter, setColourFilter] = useState('all');
  const [priceRange, setPriceRange] = useState<PriceRange>('all');
  const [sort, setSort] = useState<SortOption>(
    (searchParams.get('sort') as SortOption) || 'popular'
  );

  useEffect(() => {
    const paramCat = searchParams.get('category');
    if (paramCat) setCategory(paramCat);
    const paramSort = searchParams.get('sort') as SortOption | null;
    if (paramSort) setSort(paramSort);
    if (searchParams.get('focus') === 'search') {
      searchRef.current?.focus();
    }
  }, [searchParams]);

  const { allSizes, allColours, salesByProduct } = useMemo(() => {
    const sSet = new Set<string>();
    const cSet = new Set<string>();
    for (const p of productsWithVariants) {
      for (const v of p.variants) {
        sSet.add(v.size);
        cSet.add(v.colour);
      }
    }
    const sales = new Map<string, number>();
    for (const m of db.movements) {
      if (m.type === 'sale') {
        sales.set(m.productId, (sales.get(m.productId) ?? 0) + m.quantity);
      }
    }
    return {
      allSizes: sortSizes(Array.from(sSet)),
      allColours: Array.from(cSet).sort((a, b) => a.localeCompare(b)),
      salesByProduct: sales,
    };
  }, [productsWithVariants, db.movements]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = productsWithVariants.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (sizeFilter !== 'all' && !p.variants.some((v) => v.size === sizeFilter)) {
        return false;
      }
      if (colourFilter !== 'all' && !p.variants.some((v) => v.colour === colourFilter)) {
        return false;
      }
      if (priceRange === 'under1000' && p.sellingPrice >= 1000) return false;
      if (priceRange === '1000to2000' && (p.sellingPrice < 1000 || p.sellingPrice > 2000)) {
        return false;
      }
      if (priceRange === 'over2000' && p.sellingPrice <= 2000) return false;
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (sort) {
        case 'newest':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'price_asc':
          return a.sellingPrice - b.sellingPrice;
        case 'price_desc':
          return b.sellingPrice - a.sellingPrice;
        case 'popular':
        default:
          return (salesByProduct.get(b.id) ?? 0) - (salesByProduct.get(a.id) ?? 0);
      }
    });

    return list;
  }, [productsWithVariants, query, category, sizeFilter, colourFilter, priceRange, sort, salesByProduct]);

  const hasFilters =
    query.trim() !== '' ||
    category !== 'all' ||
    sizeFilter !== 'all' ||
    colourFilter !== 'all' ||
    priceRange !== 'all';

  const clearAll = () => {
    setQuery('');
    setCategory('all');
    setSizeFilter('all');
    setColourFilter('all');
    setPriceRange('all');
    setSearchParams({});
  };

  return (
    <div className="animate-enter space-y-5">
      <div>
        <h1 className="text-[28px] sm:text-[34px] font-bold text-[#221F1D] tracking-tight">
          {category === 'all' ? 'All styles' : category}
        </h1>
        <p className="text-[15px] text-[#6F6862] mt-0.5 tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'style' : 'styles'} available to reserve
        </p>
      </div>

      {/* Search bar */}
      <div className="relative max-w-xl">
        <label htmlFor="shop-search" className="sr-only">
          Search clothes
        </label>
        <Search className="h-4.5 w-4.5 text-[#8C837B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={searchRef}
          id="shop-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search cotton shirts, silk sarees, brand or fabric..."
          className="w-full min-h-[44px] rounded-full border border-[#E6DBD0] bg-white pl-11 pr-4 text-[15px] placeholder:text-[#988F87] shadow-soft focus:border-[#A94F32]"
        />
      </div>

      {/* Category Pill Rail */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {['all', ...CATEGORIES].map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] px-4 rounded-full border text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#221F1D] border-[#221F1D] text-white'
                  : 'bg-white border-[#EAE3DA] text-[#6F6862] hover:bg-[#F1E9DF]/60 hover:text-[#221F1D]'
              }`}
            >
              {cat === 'all' ? 'All' : cat}
            </button>
          );
        })}
      </div>

      {/* Filter & Sort Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Filter by size"
          value={sizeFilter}
          onChange={(e) => setSizeFilter(e.target.value)}
          className="min-h-[38px] rounded-full border border-[#E6DBD0] bg-white px-4 text-sm font-medium text-[#221F1D] focus:border-[#A94F32]"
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
          className="min-h-[38px] rounded-full border border-[#E6DBD0] bg-white px-4 text-sm font-medium text-[#221F1D] focus:border-[#A94F32]"
        >
          <option value="all">All colours</option>
          {allColours.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by price"
          value={priceRange}
          onChange={(e) => setPriceRange(e.target.value as PriceRange)}
          className="min-h-[38px] rounded-full border border-[#E6DBD0] bg-white px-4 text-sm font-medium text-[#221F1D] focus:border-[#A94F32]"
        >
          <option value="all">Any price</option>
          <option value="under1000">Under ₹1,000</option>
          <option value="1000to2000">₹1,000 – ₹2,000</option>
          <option value="over2000">Above ₹2,000</option>
        </select>

        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortOption)}
          className="min-h-[38px] rounded-full border border-[#E6DBD0] bg-white px-4 text-sm font-medium text-[#221F1D] focus:border-[#A94F32] sm:ml-auto"
        >
          <option value="popular">Sort: Popular</option>
          <option value="newest">Sort: New arrivals</option>
          <option value="price_asc">Price: Low to high</option>
          <option value="price_desc">Price: High to low</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1 rounded-full bg-[#F1E9DF] px-3.5 min-h-[38px] text-xs font-semibold text-[#221F1D] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Shirt}
            title="No styles found"
            description="Try removing a filter or searching with another word."
            actionLabel="Clear filters"
            onAction={clearAll}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {filtered.map((p) => (
            <StoreProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
};
