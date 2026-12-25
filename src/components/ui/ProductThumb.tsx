import React from 'react';
import type { Category } from '../../types/inventory';
import { ProductImage } from './ProductImage';

interface ProductThumbProps {
  name: string;
  category: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ProductThumb: React.FC<ProductThumbProps> = ({
  name,
  category,
  size = 'md',
}) => {
  if (size === 'sm') {
    return (
      <ProductImage
        category={category as Category}
        alt={name}
        className="h-10 w-10 rounded-xl shrink-0 border border-[#EAE3DA]"
      />
    );
  }

  if (size === 'lg') {
    return (
      <ProductImage
        category={category as Category}
        alt={name}
        className="h-44 w-36 rounded-2xl shrink-0 border border-[#EAE3DA]"
        showCategoryFallback
      />
    );
  }

  return (
    <ProductImage
      category={category as Category}
      alt={name}
      className="h-12 w-12 rounded-xl shrink-0 border border-[#EAE3DA]"
    />
  );
};
