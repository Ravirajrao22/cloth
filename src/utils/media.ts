import type { Category } from '../types/inventory';

/**
 * Local boutique photography assets saved under /public/images/.
 * ProductImage gracefully falls back to a warm sand icon card if any image fails.
 */
export const CATEGORY_IMAGE_MAP: Record<Category, string> = {
  Shirts: '/images/shirts.jpg',
  Jeans: '/images/jeans.jpg',
  Kurtas: '/images/kurtas.jpg',
  Sarees: '/images/sarees.jpg',
  'T-Shirts': '/images/tshirts.jpg',
  Trousers: '/images/trousers.jpg',
  Kids: '/images/kids.jpg',
  'Dupattas & Shawls': '/images/dupattas.jpg',
};

export function getProductImage(category: Category): string {
  return CATEGORY_IMAGE_MAP[category] ?? '/images/shirts.jpg';
}

export const COLOUR_HEX_MAP: Record<string, string> = {
  White: '#FFFFFF',
  Black: '#221F1D',
  Navy: '#213555',
  'Sky Blue': '#8AB8DC',
  Indigo: '#3B4E7A',
  Grey: '#928E89',
  Beige: '#D9C8B2',
  Olive: '#64704D',
  Maroon: '#702A36',
  Mustard: '#C9992E',
  Pink: '#DDA2B2',
  Green: '#467056',
  Cream: '#F5EFE2',
  Red: '#B5383B',
  Brown: '#7B563E',
};

export function getColourHex(colour: string): string {
  return COLOUR_HEX_MAP[colour] ?? '#C5BDB4';
}
