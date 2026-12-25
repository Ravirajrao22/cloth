import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Store, Truck, RefreshCw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { CATEGORIES } from '../../types/inventory';
import { Button } from '../../components/ui/Button';
import { ProductImage } from '../../components/ui/ProductImage';
import { Skeleton, useBriefSkeleton } from '../../components/ui/Skeleton';
import { StoreProductCard } from './StoreProductCard';

export const HomePage: React.FC = () => {
  const { db, productsWithVariants } = useStore();
  const loading = useBriefSkeleton(200);

  const { newArrivals, bestSellers } = useMemo(() => {
    const arrivals = [...productsWithVariants]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 4);

    // Best sellers ranked by recent sale movements
    const unitsSold = new Map<string, number>();
    for (const m of db.movements) {
      if (m.type === 'sale') {
        unitsSold.set(m.productId, (unitsSold.get(m.productId) ?? 0) + m.quantity);
      }
    }
    const top = [...productsWithVariants]
      .sort((a, b) => (unitsSold.get(b.id) ?? 0) - (unitsSold.get(a.id) ?? 0))
      .slice(0, 4);

    return { newArrivals: arrivals, bestSellers: top };
  }, [db.movements, productsWithVariants]);

  if (loading) {
    return (
      <div className="space-y-8">
        <Skeleton className="h-[340px] w-full rounded-3xl" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((k) => (
            <Skeleton key={k} className="aspect-[4/3] rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-enter space-y-12">
      {/* Editorial Hero Banner */}
      <section className="rounded-3xl bg-[#F1E9DF] border border-[#E6DBD0] overflow-hidden shadow-soft">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 space-y-5">
            <span className="inline-flex items-center rounded-full bg-white/90 border border-[#E6DBD0] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#A94F32]">
              New Season Edit
            </span>
            <h1 className="text-3xl sm:text-[42px] lg:text-[46px] font-bold text-[#221F1D] leading-[1.12] tracking-[-0.025em]">
              Easy cottons & timeless weaves for every day.
            </h1>
            <p className="text-[16px] text-[#5C544E] max-w-md leading-relaxed">
              Browse our curated shop rack online — reserve your size instantly for quick
              store pickup or cash on delivery at your doorstep.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/shop">
                <Button variant="primary" size="lg">
                  Shop the collection
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/shop?category=Kurtas">
                <Button variant="secondary" size="lg">
                  Explore kurtas
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3 p-4 sm:p-6 lg:p-5">
            <ProductImage
              category="Kurtas"
              alt="Handloom cotton kurtas"
              className="aspect-[3/4] rounded-2xl shadow-soft"
            />
            <ProductImage
              category="Sarees"
              alt="Indian silk and cotton sarees"
              className="aspect-[3/4] rounded-2xl shadow-soft sm:translate-y-4"
            />
          </div>
        </div>
      </section>

      {/* Shop Reassurance Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#EAE3DA] rounded-2xl p-4 flex items-center gap-3.5 shadow-soft">
          <div className="h-11 w-11 rounded-2xl bg-[#F7ECE7] text-[#A94F32] flex items-center justify-center shrink-0">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#221F1D]">Free store pickup</div>
            <div className="text-xs text-[#6F6862]">Reserved immediately, pay at counter</div>
          </div>
        </div>
        <div className="bg-white border border-[#EAE3DA] rounded-2xl p-4 flex items-center gap-3.5 shadow-soft">
          <div className="h-11 w-11 rounded-2xl bg-[#EEF3EE] text-[#5F7A61] flex items-center justify-center shrink-0">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#221F1D]">Cash on delivery</div>
            <div className="text-xs text-[#6F6862]">Free delivery on orders ₹1,999+</div>
          </div>
        </div>
        <div className="bg-white border border-[#EAE3DA] rounded-2xl p-4 flex items-center gap-3.5 shadow-soft">
          <div className="h-11 w-11 rounded-2xl bg-[#F1E9DF] text-[#6F5C4A] flex items-center justify-center shrink-0">
            <RefreshCw className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#221F1D]">Easy 7-day exchange</div>
            <div className="text-xs text-[#6F6862]">Visit our shop with tags intact</div>
          </div>
        </div>
      </section>

      {/* Category Tiles */}
      <section>
        <div className="flex items-end justify-between gap-2 mb-5">
          <div>
            <h2 className="text-2xl font-bold text-[#221F1D] tracking-tight">
              Shop by category
            </h2>
            <p className="text-sm text-[#6F6862] mt-0.5">
              Curated racks across ethnic, casual and kids wear
            </p>
          </div>
          <Link
            to="/shop"
            className="text-sm font-semibold text-[#A94F32] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat}
              to={`/shop?category=${encodeURIComponent(cat)}`}
              className="group bg-white border border-[#EAE3DA] rounded-2xl overflow-hidden shadow-soft card-lift block"
            >
              <ProductImage
                category={cat}
                alt={cat}
                className="aspect-[4/3] w-full"
                imgClassName="group-hover:scale-[1.04]"
                showCategoryFallback
              />
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <span className="text-[15px] font-semibold text-[#221F1D] truncate">
                  {cat}
                </span>
                <ArrowRight className="h-4 w-4 text-[#A94F32] opacity-70 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* New Arrivals */}
      <section>
        <div className="flex items-end justify-between gap-2 mb-5">
          <div>
            <h2 className="text-2xl font-bold text-[#221F1D] tracking-tight">
              New arrivals
            </h2>
            <p className="text-sm text-[#6F6862] mt-0.5">
              Fresh pieces added to our store shelves
            </p>
          </div>
          <Link
            to="/shop?sort=newest"
            className="text-sm font-semibold text-[#A94F32] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            See more <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {newArrivals.map((p) => (
            <StoreProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Best Sellers */}
      <section>
        <div className="flex items-end justify-between gap-2 mb-5">
          <div>
            <h2 className="text-2xl font-bold text-[#221F1D] tracking-tight">
              Best sellers
            </h2>
            <p className="text-sm text-[#6F6862] mt-0.5">
              Customer favourites picked most often
            </p>
          </div>
          <Link
            to="/shop?sort=popular"
            className="text-sm font-semibold text-[#A94F32] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            Shop popular <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {bestSellers.map((p) => (
            <StoreProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </div>
  );
};
