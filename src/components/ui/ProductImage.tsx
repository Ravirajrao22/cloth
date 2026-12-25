import React, { useState } from 'react';
import { Shirt } from 'lucide-react';
import type { Category } from '../../types/inventory';
import { getProductImage } from '../../utils/media';

interface ProductImageProps {
  category: Category;
  alt: string;
  className?: string;
  imgClassName?: string;
  showCategoryFallback?: boolean;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  category,
  alt,
  className = '',
  imgClassName = '',
  showCategoryFallback = false,
}) => {
  const [failed, setFailed] = useState(false);
  const src = getProductImage(category);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F1E9DF] text-[#8F7C6B] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="h-1/3 w-1/3 max-h-10 max-w-10 opacity-75" />
        {showCategoryFallback && (
          <span className="mt-1.5 text-[11px] font-medium uppercase tracking-wider opacity-80">
            {category.split(' ')[0]}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#F1E9DF] ${className}`}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover object-center transition-transform duration-300 ${imgClassName}`}
      />
    </div>
  );
};
