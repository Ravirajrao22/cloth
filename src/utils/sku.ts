const colourCodes: Record<string, string> = {
  White: 'WHT',
  Black: 'BLK',
  Navy: 'NVY',
  'Sky Blue': 'SKY',
  Indigo: 'IND',
  Grey: 'GRY',
  Beige: 'BGE',
  Olive: 'OLV',
  Maroon: 'MRN',
  Mustard: 'MST',
  Pink: 'PNK',
  Green: 'GRN',
  Cream: 'CRM',
  Red: 'RED',
  Brown: 'BRN',
  Teal: 'TEL',
  Peach: 'PCH',
  Yellow: 'YLW',
  Purple: 'PRP',
  Blue: 'BLU',
};

const sizeOrder = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'XXXL',
  '28',
  '30',
  '32',
  '34',
  '36',
  '38',
  '40',
  '42',
  '2-3Y',
  '4-5Y',
  '6-7Y',
  '8-9Y',
  '10-11Y',
  'Free Size',
];

export function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const ia = sizeOrder.indexOf(a);
    const ib = sizeOrder.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
}

export function generateSku(
  category: string,
  productName: string,
  size: string,
  colour: string,
  existingSkus: Set<string> = new Set()
): string {
  const catCode = category
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'ITM';

  const nameTokens = productName
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const nameCode =
    nameTokens.length >= 2
      ? `${nameTokens[0].slice(0, 2)}${nameTokens[nameTokens.length - 1].slice(0, 2)}`
      : (nameTokens[0] || 'PROD').slice(0, 4);

  const colCode =
    colourCodes[colour] ||
    colour
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase() ||
    'CLR';

  const szCode =
    size === 'Free Size'
      ? 'FS'
      : size.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4) || 'SZ';

  const base = `${catCode}-${nameCode}-${colCode}-${szCode}`;
  let candidate = base;
  let suffix = 2;
  while (existingSkus.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}_${ts}${rand}`;
}
