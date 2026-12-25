import type {
  Category,
  CustomerOrder,
  Product,
  StaffUser,
  StockMovement,
  StoreDatabase,
  Supplier,
  Variant,
} from '../types/inventory';
import { generateSku } from '../utils/sku';

/** Simple seeded PRNG so demo data is realistic and repeatable */
function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface ProductSeed {
  name: string;
  category: Category;
  brand: string;
  fabric: string;
  supplierIndex: number;
  purchasePrice: number;
  sellingPrice: number;
  sizes: string[];
  colours: string[];
  lowLimit: number;
  demand: 'high' | 'medium' | 'slow';
  description: string;
  baseQty: number;
}

const PRODUCT_SEEDS: ProductSeed[] = [
  // Shirts (5)
  {
    name: 'Classic Cotton Formal Shirt',
    category: 'Shirts',
    brand: 'Raymond',
    fabric: '100% Cotton',
    supplierIndex: 1,
    purchasePrice: 780,
    sellingPrice: 1399,
    sizes: ['M', 'L', 'XL'],
    colours: ['White', 'Sky Blue'],
    lowLimit: 4,
    demand: 'high',
    description: 'Regular fit office shirt with crisp collar and easy-iron finish.',
    baseQty: 14,
  },
  {
    name: 'Linen Mandarin Collar Shirt',
    category: 'Shirts',
    brand: 'Linen Club',
    fabric: 'Pure Linen',
    supplierIndex: 1,
    purchasePrice: 1050,
    sellingPrice: 1899,
    sizes: ['M', 'L', 'XL'],
    colours: ['Beige', 'Olive'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Breathable summer shirt with Chinese collar and wooden buttons.',
    baseQty: 10,
  },
  {
    name: 'Checked Flannel Casual Shirt',
    category: 'Shirts',
    brand: 'Arrow Sport',
    fabric: 'Brushed Cotton',
    supplierIndex: 1,
    purchasePrice: 820,
    sellingPrice: 1499,
    sizes: ['S', 'M', 'L', 'XL'],
    colours: ['Maroon', 'Navy'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Soft brushed cotton checks ideal for evening wear.',
    baseQty: 9,
  },
  {
    name: 'Oxford Button-Down Shirt',
    category: 'Shirts',
    brand: 'Louis Philippe',
    fabric: 'Oxford Cotton',
    supplierIndex: 1,
    purchasePrice: 920,
    sellingPrice: 1699,
    sizes: ['M', 'L', 'XL'],
    colours: ['Navy', 'White'],
    lowLimit: 3,
    demand: 'high',
    description: 'Smart casual slim-fit Oxford shirt with chest pocket.',
    baseQty: 12,
  },
  {
    name: 'Printed Half-Sleeve Resort Shirt',
    category: 'Shirts',
    brand: 'Vero Moda Men',
    fabric: 'Viscose Rayon',
    supplierIndex: 2,
    purchasePrice: 640,
    sellingPrice: 1199,
    sizes: ['S', 'M', 'L'],
    colours: ['Cream', 'Green'],
    lowLimit: 3,
    demand: 'slow',
    description: 'Lightweight printed shirt suited for holidays and warm weather.',
    baseQty: 8,
  },

  // Jeans (4)
  {
    name: 'Slim Stretch Dark Jeans',
    category: 'Jeans',
    brand: "Levi's",
    fabric: 'Cotton Elastane Denim',
    supplierIndex: 4,
    purchasePrice: 1150,
    sellingPrice: 2199,
    sizes: ['30', '32', '34', '36'],
    colours: ['Indigo', 'Black'],
    lowLimit: 3,
    demand: 'high',
    description: 'Mid-rise slim fit stretch denim built for daily comfort.',
    baseQty: 13,
  },
  {
    name: 'Regular Fit Stone-Wash Jeans',
    category: 'Jeans',
    brand: 'Wrangler',
    fabric: '100% Cotton Denim',
    supplierIndex: 4,
    purchasePrice: 980,
    sellingPrice: 1899,
    sizes: ['30', '32', '34', '36'],
    colours: ['Sky Blue', 'Indigo'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Classic straight leg denim with light stone-wash finish.',
    baseQty: 10,
  },
  {
    name: 'Tapered Cargo Denim Jeans',
    category: 'Jeans',
    brand: 'Pepe Jeans',
    fabric: 'Heavy Twill Denim',
    supplierIndex: 4,
    purchasePrice: 1280,
    sellingPrice: 2399,
    sizes: ['30', '32', '34'],
    colours: ['Grey', 'Olive'],
    lowLimit: 3,
    demand: 'slow',
    description: 'Relaxed thigh with tapered ankle and utility side pockets.',
    baseQty: 7,
  },
  {
    name: 'Women High-Rise Straight Jeans',
    category: 'Jeans',
    brand: 'Only',
    fabric: 'Soft Stretch Denim',
    supplierIndex: 4,
    purchasePrice: 1020,
    sellingPrice: 1999,
    sizes: ['28', '30', '32', '34'],
    colours: ['Black', 'Sky Blue'],
    lowLimit: 3,
    demand: 'high',
    description: 'Comfortable high-waist straight cut jeans with ankle hem.',
    baseQty: 11,
  },

  // Kurtas (5)
  {
    name: 'Jaipur Block Print Straight Kurta',
    category: 'Kurtas',
    brand: 'Jaipur Looms',
    fabric: 'Handloom Cotton',
    supplierIndex: 2,
    purchasePrice: 540,
    sellingPrice: 1099,
    sizes: ['S', 'M', 'L', 'XL'],
    colours: ['Mustard', 'Indigo'],
    lowLimit: 4,
    demand: 'high',
    description: 'Hand-block printed daily wear cotton kurta with side pockets.',
    baseQty: 14,
  },
  {
    name: 'Chanderi Festive Kurta',
    category: 'Kurtas',
    brand: 'Fabindia',
    fabric: 'Chanderi Silk Blend',
    supplierIndex: 2,
    purchasePrice: 1180,
    sellingPrice: 2299,
    sizes: ['M', 'L', 'XL'],
    colours: ['Maroon', 'Cream'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Subtle zari woven festive kurta with soft cotton lining.',
    baseQty: 9,
  },
  {
    name: 'Lucknowi Chikankari Kurta',
    category: 'Kurtas',
    brand: 'Biba',
    fabric: 'Mulmul Cotton',
    supplierIndex: 2,
    purchasePrice: 890,
    sellingPrice: 1749,
    sizes: ['S', 'M', 'L', 'XL'],
    colours: ['White', 'Pink'],
    lowLimit: 3,
    demand: 'high',
    description: 'Delicate hand-embroidered chikankari kurta for daytime events.',
    baseQty: 11,
  },
  {
    name: 'Men Pathani Cotton Kurta',
    category: 'Kurtas',
    brand: 'Manyavar',
    fabric: 'Slub Cotton',
    supplierIndex: 2,
    purchasePrice: 760,
    sellingPrice: 1499,
    sizes: ['M', 'L', 'XL', 'XXL'],
    colours: ['Black', 'Olive'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Relaxed silhouette with shoulder tabs and Mandarin neckline.',
    baseQty: 9,
  },
  {
    name: 'Mirror Work Anarkali Kurta',
    category: 'Kurtas',
    brand: 'W for Woman',
    fabric: 'Rayon Slub',
    supplierIndex: 2,
    purchasePrice: 1320,
    sellingPrice: 2599,
    sizes: ['S', 'M', 'L'],
    colours: ['Red', 'Navy'],
    lowLimit: 2,
    demand: 'slow',
    description: 'Flared festive Anarkali kurta with delicate foil mirror border.',
    baseQty: 6,
  },

  // Sarees (4)
  {
    name: 'Soft Kanjivaram Silk Saree',
    category: 'Sarees',
    brand: 'Kala Niketan',
    fabric: 'Pure Silk Blend',
    supplierIndex: 0,
    purchasePrice: 2450,
    sellingPrice: 4499,
    sizes: ['Free Size'],
    colours: ['Maroon', 'Green', 'Mustard'],
    lowLimit: 2,
    demand: 'medium',
    description: 'Traditional woven zari border saree with matching unstitched blouse.',
    baseQty: 7,
  },
  {
    name: 'Banarasi Georgette Saree',
    category: 'Sarees',
    brand: 'Surat Heritage',
    fabric: 'Khaddi Georgette',
    supplierIndex: 0,
    purchasePrice: 1850,
    sellingPrice: 3499,
    sizes: ['Free Size'],
    colours: ['Pink', 'Navy', 'Red'],
    lowLimit: 2,
    demand: 'high',
    description: 'Easy-drape Banarasi buttis saree ideal for wedding functions.',
    baseQty: 9,
  },
  {
    name: 'Everyday Handloom Cotton Saree',
    category: 'Sarees',
    brand: 'Tant House',
    fabric: '100% Cotton',
    supplierIndex: 0,
    purchasePrice: 580,
    sellingPrice: 1149,
    sizes: ['Free Size'],
    colours: ['Cream', 'Sky Blue', 'Beige'],
    lowLimit: 3,
    demand: 'high',
    description: 'Lightweight breathable saree for office and everyday wear.',
    baseQty: 14,
  },
  {
    name: 'Floral Linen Zari Saree',
    category: 'Sarees',
    brand: 'Surat Heritage',
    fabric: 'Cotton Linen',
    supplierIndex: 0,
    purchasePrice: 1120,
    sellingPrice: 2149,
    sizes: ['Free Size'],
    colours: ['Grey', 'Pink'],
    lowLimit: 2,
    demand: 'slow',
    description: 'Subtle digital floral print with silver tissue pallu.',
    baseQty: 6,
  },

  // T-Shirts (4)
  {
    name: 'Heavy Pique Polo T-Shirt',
    category: 'T-Shirts',
    brand: 'U.S. Polo Assn.',
    fabric: '220 GSM Cotton Pique',
    supplierIndex: 3,
    purchasePrice: 460,
    sellingPrice: 899,
    sizes: ['S', 'M', 'L', 'XL'],
    colours: ['Navy', 'White', 'Olive'],
    lowLimit: 4,
    demand: 'high',
    description: 'Durable honeycomb pique polo that holds shape wash after wash.',
    baseQty: 15,
  },
  {
    name: 'Basic Crew Neck Cotton Tee',
    category: 'T-Shirts',
    brand: 'Jockey',
    fabric: '100% Combed Cotton',
    supplierIndex: 3,
    purchasePrice: 240,
    sellingPrice: 499,
    sizes: ['S', 'M', 'L', 'XL'],
    colours: ['Black', 'Grey', 'White'],
    lowLimit: 5,
    demand: 'high',
    description: 'Soft bio-washed everyday essential round-neck T-shirt.',
    baseQty: 18,
  },
  {
    name: 'Striped Henley Full-Sleeve Tee',
    category: 'T-Shirts',
    brand: 'Roadster',
    fabric: 'Cotton Jersey',
    supplierIndex: 3,
    purchasePrice: 380,
    sellingPrice: 749,
    sizes: ['M', 'L', 'XL'],
    colours: ['Navy', 'Maroon'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Casual three-button Henley neck tee for mild evenings.',
    baseQty: 10,
  },
  {
    name: 'Oversized Textured Drop Tee',
    category: 'T-Shirts',
    brand: 'H&M Style',
    fabric: 'Heavy Terry Cotton',
    supplierIndex: 3,
    purchasePrice: 410,
    sellingPrice: 799,
    sizes: ['S', 'M', 'L'],
    colours: ['Beige', 'Black'],
    lowLimit: 3,
    demand: 'slow',
    description: 'Boxy relaxed fit T-shirt with matte waffle texture.',
    baseQty: 8,
  },

  // Trousers (3)
  {
    name: 'Stretch Cotton Chino Trousers',
    category: 'Trousers',
    brand: 'Van Heusen',
    fabric: 'Cotton Twill',
    supplierIndex: 1,
    purchasePrice: 860,
    sellingPrice: 1699,
    sizes: ['30', '32', '34', '36'],
    colours: ['Beige', 'Navy'],
    lowLimit: 3,
    demand: 'high',
    description: 'Tailored smart chinos with slant pockets and soft stretch.',
    baseQty: 11,
  },
  {
    name: 'Pleated Formal Office Trousers',
    category: 'Trousers',
    brand: 'Park Avenue',
    fabric: 'Poly-Viscose Blend',
    supplierIndex: 1,
    purchasePrice: 910,
    sellingPrice: 1799,
    sizes: ['32', '34', '36', '38'],
    colours: ['Grey', 'Black'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Wrinkle-resistant pleated trouser suitable for daily office use.',
    baseQty: 9,
  },
  {
    name: 'Relaxed Linen Drawstring Pants',
    category: 'Trousers',
    brand: 'Fabindia',
    fabric: 'Cotton Linen',
    supplierIndex: 2,
    purchasePrice: 740,
    sellingPrice: 1449,
    sizes: ['M', 'L', 'XL'],
    colours: ['Cream', 'Brown'],
    lowLimit: 2,
    demand: 'slow',
    description: 'Airy weekend trouser with half-elastic waistband and tie cord.',
    baseQty: 7,
  },

  // Kids (3)
  {
    name: 'Kids Cotton Kurta Pyjama Set',
    category: 'Kids',
    brand: 'Hopscotch',
    fabric: 'Soft Cambric Cotton',
    supplierIndex: 5,
    purchasePrice: 440,
    sellingPrice: 899,
    sizes: ['2-3Y', '4-5Y', '6-7Y'],
    colours: ['Mustard', 'Sky Blue'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Comfortable festive two-piece set with elasticated pyjama.',
    baseQty: 10,
  },
  {
    name: 'Kids Striped Polo & Shorts',
    category: 'Kids',
    brand: 'Mothercare',
    fabric: '100% Cotton Knit',
    supplierIndex: 5,
    purchasePrice: 390,
    sellingPrice: 799,
    sizes: ['2-3Y', '4-5Y', '6-7Y', '8-9Y'],
    colours: ['Navy', 'Green'],
    lowLimit: 3,
    demand: 'high',
    description: 'Play-ready breathable co-ord set with gentle cotton stitching.',
    baseQty: 11,
  },
  {
    name: 'Kids Floral Cotton Frock',
    category: 'Kids',
    brand: 'Mini Klub',
    fabric: 'Poplin Cotton',
    supplierIndex: 5,
    purchasePrice: 420,
    sellingPrice: 849,
    sizes: ['2-3Y', '4-5Y', '6-7Y'],
    colours: ['Pink', 'White'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Sleeveless gathered dress with soft cotton inner lining.',
    baseQty: 9,
  },

  // Dupattas & Shawls (2)
  {
    name: 'Bandhani Silk Blend Dupatta',
    category: 'Dupattas & Shawls',
    brand: 'Jaipur Looms',
    fabric: 'Silk Viscose',
    supplierIndex: 2,
    purchasePrice: 340,
    sellingPrice: 699,
    sizes: ['Free Size'],
    colours: ['Red', 'Mustard', 'Green'],
    lowLimit: 3,
    demand: 'medium',
    description: 'Traditional Bandhani tie-dye dupatta with small tassel edges.',
    baseQty: 10,
  },
  {
    name: 'Soft Woollen Kullu Shawl',
    category: 'Dupattas & Shawls',
    brand: 'Himalaya Weaves',
    fabric: 'Acrylic Wool Blend',
    supplierIndex: 5,
    purchasePrice: 680,
    sellingPrice: 1299,
    sizes: ['Free Size'],
    colours: ['Brown', 'Maroon', 'Black'],
    lowLimit: 2,
    demand: 'slow',
    description: 'Warm woven shawl with traditional geometric border.',
    baseQty: 7,
  },
];

export function createSeedDatabase(): StoreDatabase {
  const rng = createRng(20261225);
  const now = new Date();
  const daysAgo = (days: number, hour = 11, minute = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hour, minute, Math.floor(rng() * 59), 0);
    return d.toISOString();
  };

  const staff: StaffUser[] = [
    { id: 'usr_rajesh', name: 'Rajesh Gupta', role: 'Owner' },
    { id: 'usr_priya', name: 'Priya Sharma', role: 'Counter Staff' },
    { id: 'usr_amit', name: 'Amit Verma', role: 'Counter Staff' },
  ];

  const suppliers: Supplier[] = [
    {
      id: 'sup_surat',
      name: 'Surat Silk Mills',
      contactPerson: 'Mahesh Patel',
      phone: '+91 98250 44120',
      email: 'orders@suratsilkmills.in',
      city: 'Surat, Gujarat',
      address: 'Shop 42, Millennium Textile Market, Ring Road, Surat 395002',
      gstNumber: '24AABCS1429B1Z5',
      notes: 'Main saree supplier. Dispatch takes 3–4 days by transport.',
      createdAt: daysAgo(120),
    },
    {
      id: 'sup_arvind',
      name: 'Arvind Apparel Distributors',
      contactPerson: 'Nikhil Desai',
      phone: '+91 98980 22315',
      email: 'nikhil@arvinddist.in',
      city: 'Ahmedabad, Gujarat',
      address: 'Plot 18, Naroda Industrial Estate, Ahmedabad 382330',
      gstNumber: '24AADCA8831K1Z9',
      notes: 'Formal shirts and trousers. Minimum order 25 pieces per style.',
      createdAt: daysAgo(115),
    },
    {
      id: 'sup_jaipur',
      name: 'Jaipur Handloom House',
      contactPerson: 'Sunita Rathore',
      phone: '+91 94140 77890',
      email: 'sales@jaipurhandloom.in',
      city: 'Jaipur, Rajasthan',
      address: 'B-12, Johari Bazaar Lane, Jaipur 302003',
      gstNumber: '08AAFCJ5612D1Z2',
      notes: 'Block print kurtas and dupattas. Seasonal colours restock monthly.',
      createdAt: daysAgo(110),
    },
    {
      id: 'sup_tiruppur',
      name: 'Tiruppur Knitwear Co.',
      contactPerson: 'Karthik Subramanian',
      phone: '+91 98422 61540',
      email: 'dispatch@tiruppurknit.in',
      city: 'Tiruppur, Tamil Nadu',
      address: '74, Avinashi Main Road, Tiruppur 641602',
      gstNumber: '33AAECT9024N1Z8',
      notes: 'Best rates on polo and crew-neck tees. 2% discount on cash settlement.',
      createdAt: daysAgo(105),
    },
    {
      id: 'sup_mumbai',
      name: 'Mumbai Denim Traders',
      contactPerson: 'Imran Shaikh',
      phone: '+91 98201 33489',
      email: 'imran@mumbaidenim.in',
      city: 'Mumbai, Maharashtra',
      address: 'Unit 9, Dadar West Wholesale Garment Hub, Mumbai 400028',
      gstNumber: '27ABCPM7741F1Z1',
      notes: 'Men and women jeans. Fast replacement on size 30–34.',
      createdAt: daysAgo(100),
    },
    {
      id: 'sup_ludhiana',
      name: 'Ludhiana Woollens & Kids',
      contactPerson: 'Harpreet Singh',
      phone: '+91 98140 55901',
      email: 'accounts@ludhianakids.in',
      city: 'Ludhiana, Punjab',
      address: 'SCO 5, Gandhi Nagar Market, Ludhiana 141008',
      gstNumber: '03AABCL3190H1Z4',
      notes: 'Kids sets and winter shawls. Call 2 days ahead for urgent orders.',
      createdAt: daysAgo(95),
    },
  ];

  const products: Product[] = [];
  const variants: Variant[] = [];
  const movements: StockMovement[] = [];
  const existingSkus = new Set<string>();

  let movementCounter = 1;
  let deliverySeq = 1001;
  let receiptSeq = 5001;

  const pushMovement = (m: Omit<StockMovement, 'id'>) => {
    movements.push({
      id: `mov_${String(movementCounter++).padStart(5, '0')}`,
      ...m,
    });
  };

  // Create products & variants with opening stock delivered ~60 days ago
  const productMeta: Array<{
    product: Product;
    variants: Variant[];
    demand: ProductSeed['demand'];
    lowLimit: number;
  }> = [];

  PRODUCT_SEEDS.forEach((seed, pIdx) => {
    const productId = `prod_${String(pIdx + 1).padStart(3, '0')}`;
    const supplier = suppliers[seed.supplierIndex];
    const createdAt = daysAgo(62 - (pIdx % 5), 10, 15);
    const product: Product = {
      id: productId,
      name: seed.name,
      category: seed.category,
      brand: seed.brand,
      fabric: seed.fabric,
      supplierId: supplier.id,
      purchasePrice: seed.purchasePrice,
      sellingPrice: seed.sellingPrice,
      description: seed.description,
      createdAt,
      updatedAt: createdAt,
    };
    products.push(product);

    const pVariants: Variant[] = [];
    const deliveryRef = `DLV-${deliverySeq + (pIdx % 6)}`;
    const openingDay = 58 - (pIdx % 5);

    seed.sizes.forEach((size) => {
      seed.colours.forEach((colour) => {
        const sku = generateSku(seed.category, seed.name, size, colour, existingSkus);
        existingSkus.add(sku);
        const variantId = `var_${String(variants.length + 1).padStart(4, '0')}`;
        const initialQty = seed.baseQty + Math.floor(rng() * 6);
        const variant: Variant = {
          id: variantId,
          productId,
          size,
          colour,
          sku,
          quantity: initialQty,
          lowStockLimit: seed.lowLimit,
        };
        variants.push(variant);
        pVariants.push(variant);

        pushMovement({
          type: 'purchase',
          productId,
          variantId,
          productName: product.name,
          category: product.category,
          sku: variant.sku,
          variantLabel: `${variant.size} / ${variant.colour}`,
          quantityChange: initialQty,
          quantity: initialQty,
          unitPrice: product.purchasePrice,
          supplierId: supplier.id,
          referenceNo: deliveryRef,
          date: daysAgo(openingDay, 10, 30),
          user: staff[0].name,
          note: 'Opening stock delivery',
        });
      });
    });

    productMeta.push({
      product,
      variants: pVariants,
      demand: seed.demand,
      lowLimit: seed.lowLimit,
    });
  });

  deliverySeq += 6;

  // Simulate mid-period restocks (~32 days ago and ~14 days ago)
  const addRestock = (dayAgo: number, targetProducts: typeof productMeta, note: string) => {
    const ref = `DLV-${deliverySeq++}`;
    targetProducts.forEach(({ product, variants: pVars }) => {
      const pickCount = Math.max(1, Math.floor(pVars.length / 2));
      for (let i = 0; i < pickCount; i++) {
        const v = pVars[Math.floor(rng() * pVars.length)];
        const qty = 6 + Math.floor(rng() * 6);
        v.quantity += qty;
        pushMovement({
          type: 'purchase',
          productId: product.id,
          variantId: v.id,
          productName: product.name,
          category: product.category,
          sku: v.sku,
          variantLabel: `${v.size} / ${v.colour}`,
          quantityChange: qty,
          quantity: qty,
          unitPrice: product.purchasePrice,
          supplierId: product.supplierId,
          referenceNo: ref,
          date: daysAgo(dayAgo, 11, 20),
          user: staff[0].name,
          note,
        });
      }
    });
  };

  const highDemandMeta = productMeta.filter((m) => m.demand === 'high');
  addRestock(34, highDemandMeta.slice(0, 6), 'Regular monthly restock');
  addRestock(18, highDemandMeta.slice(4), 'Weekend rush refill');

  // Simulate 56 days of sales (from 55 days ago through today)
  const paymentMethods: Array<'Cash' | 'UPI' | 'Card'> = ['UPI', 'Cash', 'UPI', 'Card', 'UPI', 'Cash'];
  const customerNames = [
    'Ananya Mehta',
    'Rohan Kulkarni',
    'Sneha Joshi',
    'Vikram Nair',
    'Kavita Rao',
    'Siddharth Jain',
    'Pooja Malhotra',
    'Walk-in Customer',
    'Walk-in Customer',
    'Walk-in Customer',
  ];

  // Build weighted pools for sales (keep slow products unsold for last 35+ days!)
  const activeHigh = productMeta.filter((m) => m.demand === 'high');
  const activeMedium = productMeta.filter((m) => m.demand === 'medium');
  const activeSlow = productMeta.filter((m) => m.demand === 'slow');

  for (let d = 55; d >= 0; d--) {
    const isToday = d === 0;
    const isWeekend = new Date(daysAgo(d)).getDay() === 0 || new Date(daysAgo(d)).getDay() === 6;
    const salesCount = isToday ? 4 : isWeekend ? 3 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 3);

    for (let s = 0; s < salesCount; s++) {
      const receiptNo = `INV-${receiptSeq++}`;
      const cashier = staff[s % 2 === 0 ? 1 : 2].name;
      const paymentMethod = paymentMethods[Math.floor(rng() * paymentMethods.length)];
      const customerName = customerNames[Math.floor(rng() * customerNames.length)];
      const hour = isToday ? Math.max(9, Math.min(20, 10 + s * 2)) : 11 + Math.floor(rng() * 9);
      const saleDate = daysAgo(d, hour, Math.floor(rng() * 50));

      const itemLines = isToday ? 1 + (s % 2) : 1 + Math.floor(rng() * 2);
      for (let l = 0; l < itemLines; l++) {
        // Choose product based on demand; slow items only sell > 36 days ago
        const roll = rng();
        let pool = activeHigh;
        if (roll > 0.62 && roll <= 0.92) pool = activeMedium;
        else if (roll > 0.92 && d > 36) pool = activeSlow;

        const chosen = pool[Math.floor(rng() * pool.length)];
        const inStockVars = chosen.variants.filter((v) => v.quantity >= 2);
        if (inStockVars.length === 0) continue;

        const v = inStockVars[Math.floor(rng() * inStockVars.length)];
        const maxQty = Math.min(2, v.quantity - 1);
        const qty = maxQty >= 2 && rng() > 0.7 ? 2 : 1;
        if (v.quantity - qty < 0) continue;

        v.quantity -= qty;
        const discount = rng() > 0.8 ? Math.round(chosen.product.sellingPrice * qty * 0.05) : 0;

        pushMovement({
          type: 'sale',
          productId: chosen.product.id,
          variantId: v.id,
          productName: chosen.product.name,
          category: chosen.product.category,
          sku: v.sku,
          variantLabel: `${v.size} / ${v.colour}`,
          quantityChange: -qty,
          quantity: qty,
          unitPrice: chosen.product.sellingPrice,
          discountAmount: discount,
          referenceNo: receiptNo,
          customerName,
          paymentMethod,
          date: saleDate,
          user: cashier,
          note: discount > 0 ? 'Counter sale with 5% festive discount' : 'Counter sale',
        });
      }
    }
  }

  // Create realistic low-stock & out-of-stock scenarios so dashboard highlights are meaningful
  const forceOutIndices = [0, 5, 9, 15];
  forceOutIndices.forEach((pIdx, idx) => {
    const meta = productMeta[pIdx];
    const v = meta?.variants[idx % meta.variants.length];
    if (v && v.quantity > 0) {
      const removed = v.quantity;
      v.quantity = 0;
      pushMovement({
        type: 'sale',
        productId: meta.product.id,
        variantId: v.id,
        productName: meta.product.name,
        category: meta.product.category,
        sku: v.sku,
        variantLabel: `${v.size} / ${v.colour}`,
        quantityChange: -removed,
        quantity: removed,
        unitPrice: meta.product.sellingPrice,
        referenceNo: `INV-${receiptSeq++}`,
        customerName: 'Walk-in Customer',
        paymentMethod: 'UPI',
        date: daysAgo(1 + idx, 16, 10),
        user: staff[1].name,
        note: 'Sold out remaining pieces',
      });
    }
  });

  const forceLowIndices = [1, 3, 8, 11, 18, 22, 26];
  forceLowIndices.forEach((pIdx, idx) => {
    const meta = productMeta[pIdx];
    const v = meta?.variants[0];
    if (v && v.quantity > v.lowStockLimit) {
      const target = Math.max(1, Math.min(2, v.lowStockLimit));
      const diff = v.quantity - target;
      v.quantity = target;
      pushMovement({
        type: 'sale',
        productId: meta.product.id,
        variantId: v.id,
        productName: meta.product.name,
        category: meta.product.category,
        sku: v.sku,
        variantLabel: `${v.size} / ${v.colour}`,
        quantityChange: -diff,
        quantity: diff,
        unitPrice: meta.product.sellingPrice,
        referenceNo: `INV-${receiptSeq++}`,
        customerName: idx % 2 === 0 ? 'Ananya Mehta' : 'Walk-in Customer',
        paymentMethod: 'Card',
        date: daysAgo(2 + idx, 14, 30),
        user: staff[2].name,
        note: 'Bulk counter order',
      });
    }
  });

  // Add realistic returns, damages & corrections
  const sampleReturn = productMeta[2].variants[1];
  sampleReturn.quantity += 1;
  pushMovement({
    type: 'return',
    productId: productMeta[2].product.id,
    variantId: sampleReturn.id,
    productName: productMeta[2].product.name,
    category: productMeta[2].product.category,
    sku: sampleReturn.sku,
    variantLabel: `${sampleReturn.size} / ${sampleReturn.colour}`,
    quantityChange: 1,
    quantity: 1,
    unitPrice: productMeta[2].product.sellingPrice,
    customerName: 'Rohan Kulkarni',
    date: daysAgo(5, 13, 15),
    user: staff[1].name,
    note: 'Size exchange return — tags intact',
  });

  const sampleDamage = productMeta[6].variants[0];
  if (sampleDamage.quantity > 1) {
    sampleDamage.quantity -= 1;
    pushMovement({
      type: 'damage',
      productId: productMeta[6].product.id,
      variantId: sampleDamage.id,
      productName: productMeta[6].product.name,
      category: productMeta[6].product.category,
      sku: sampleDamage.sku,
      variantLabel: `${sampleDamage.size} / ${sampleDamage.colour}`,
      quantityChange: -1,
      quantity: 1,
      unitPrice: productMeta[6].product.purchasePrice,
      date: daysAgo(9, 17, 45),
      user: staff[0].name,
      note: 'Broken zipper found during shelf check',
    });
  }

  const sampleCorrection = productMeta[19].variants[2];
  sampleCorrection.quantity += 1;
  pushMovement({
    type: 'correction',
    productId: productMeta[19].product.id,
    variantId: sampleCorrection.id,
    productName: productMeta[19].product.name,
    category: productMeta[19].product.category,
    sku: sampleCorrection.sku,
    variantLabel: `${sampleCorrection.size} / ${sampleCorrection.colour}`,
    quantityChange: 1,
    quantity: 1,
    unitPrice: productMeta[19].product.purchasePrice,
    date: daysAgo(12, 19, 10),
    user: staff[0].name,
    note: 'Physical stock count found 1 extra piece in store room',
  });

  const sampleDamage2 = productMeta[14].variants[0];
  if (sampleDamage2.quantity > 1) {
    sampleDamage2.quantity -= 1;
    pushMovement({
      type: 'damage',
      productId: productMeta[14].product.id,
      variantId: sampleDamage2.id,
      productName: productMeta[14].product.name,
      category: productMeta[14].product.category,
      sku: sampleDamage2.sku,
      variantLabel: `${sampleDamage2.size} / ${sampleDamage2.colour}`,
      quantityChange: -1,
      quantity: 1,
      unitPrice: productMeta[14].product.purchasePrice,
      date: daysAgo(21, 15, 20),
      user: staff[1].name,
      note: 'Minor stain on border — moved out of saleable stock',
    });
  }

  // Sort newest first
  movements.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Seed realistic online customer orders (2 New, 1 Accepted, 1 Packed, 1 Ready, 1 Completed)
  // Pick variants with comfortable stock so reservations never exceed physical stock
  const findHealthyVariant = (productIdx: number, minQty = 4) => {
    const meta = productMeta[productIdx];
    const v = meta?.variants.find((x) => x.quantity >= minQty) ?? meta?.variants[0];
    return v && meta ? { product: meta.product, variant: v } : null;
  };

  const buildOrderLine = (product: Product, variant: Variant, qty: number) => ({
    variantId: variant.id,
    productId: product.id,
    productName: product.name,
    category: product.category,
    sku: variant.sku,
    size: variant.size,
    colour: variant.colour,
    variantLabel: `${variant.size} / ${variant.colour}`,
    quantity: qty,
    unitPrice: product.sellingPrice,
    lineTotal: qty * product.sellingPrice,
  });

  const orders: CustomerOrder[] = [];
  let orderSeq = 2001;

  const p0 = findHealthyVariant(10, 4);
  const p1 = findHealthyVariant(12, 4);
  if (p0 && p1) {
    const items = [buildOrderLine(p0.product, p0.variant, 1), buildOrderLine(p1.product, p1.variant, 1)];
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const createdAt = daysAgo(0, 11, 20);
    orders.push({
      id: 'ord_seed_1',
      orderNo: `ORD-${orderSeq++}`,
      status: 'new',
      fulfilment: 'delivery',
      paymentMethod: 'cash_on_delivery',
      customerName: 'Ananya Mehta',
      customerPhone: '9820112233',
      deliveryAddress: '14B, Rosewood Apartments, Linking Road, Bandra West, Mumbai 400050',
      note: 'Please gift-wrap if possible.',
      items,
      subtotal,
      deliveryFee: 0,
      total: subtotal,
      createdAt,
      updatedAt: createdAt,
      statusHistory: [{ status: 'new', at: createdAt, by: 'Customer', note: 'Order placed online' }],
    });
  }

  const p2 = findHealthyVariant(16, 4);
  if (p2) {
    const items = [buildOrderLine(p2.product, p2.variant, 1)];
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const createdAt = daysAgo(0, 13, 5);
    orders.push({
      id: 'ord_seed_2',
      orderNo: `ORD-${orderSeq++}`,
      status: 'new',
      fulfilment: 'pickup',
      paymentMethod: 'pay_on_pickup',
      customerName: 'Sneha Joshi',
      customerPhone: '9833445566',
      note: 'Will collect after 6 PM today.',
      items,
      subtotal,
      deliveryFee: 0,
      total: subtotal,
      createdAt,
      updatedAt: createdAt,
      statusHistory: [{ status: 'new', at: createdAt, by: 'Customer', note: 'Order placed online' }],
    });
  }

  const p3 = findHealthyVariant(3, 4);
  if (p3) {
    const items = [buildOrderLine(p3.product, p3.variant, 1)];
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const createdAt = daysAgo(1, 15, 10);
    const accAt = daysAgo(1, 16, 0);
    orders.push({
      id: 'ord_seed_3',
      orderNo: `ORD-${orderSeq++}`,
      status: 'accepted',
      fulfilment: 'pickup',
      paymentMethod: 'pay_on_pickup',
      customerName: 'Rohan Kulkarni',
      customerPhone: '9811223344',
      items,
      subtotal,
      deliveryFee: 0,
      total: subtotal,
      createdAt,
      updatedAt: accAt,
      statusHistory: [
        { status: 'new', at: createdAt, by: 'Customer' },
        { status: 'accepted', at: accAt, by: staff[1].name, note: 'Confirmed stock on rack' },
      ],
    });
  }

  const p4 = findHealthyVariant(19, 4);
  if (p4) {
    const items = [buildOrderLine(p4.product, p4.variant, 2)];
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const deliveryFee = subtotal >= 1999 ? 0 : 99;
    const createdAt = daysAgo(1, 10, 40);
    const readyAt = daysAgo(0, 10, 15);
    orders.push({
      id: 'ord_seed_4',
      orderNo: `ORD-${orderSeq++}`,
      status: 'ready',
      fulfilment: 'delivery',
      paymentMethod: 'cash_on_delivery',
      customerName: 'Ananya Mehta',
      customerPhone: '9820112233',
      deliveryAddress: '14B, Rosewood Apartments, Linking Road, Bandra West, Mumbai 400050',
      items,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      createdAt,
      updatedAt: readyAt,
      statusHistory: [
        { status: 'new', at: createdAt, by: 'Customer' },
        { status: 'accepted', at: daysAgo(1, 11, 5), by: staff[0].name },
        { status: 'packed', at: daysAgo(1, 14, 30), by: staff[2].name },
        { status: 'ready', at: readyAt, by: staff[2].name, note: 'Dispatched with local rider' },
      ],
    });
  }

  const p5 = findHealthyVariant(25, 3);
  if (p5) {
    const items = [buildOrderLine(p5.product, p5.variant, 1)];
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const createdAt = daysAgo(5, 11, 0);
    const doneAt = daysAgo(4, 17, 25);
    orders.push({
      id: 'ord_seed_5',
      orderNo: `ORD-${orderSeq++}`,
      status: 'completed',
      fulfilment: 'pickup',
      paymentMethod: 'pay_on_pickup',
      customerName: 'Ananya Mehta',
      customerPhone: '9820112233',
      items,
      subtotal,
      deliveryFee: 0,
      total: subtotal,
      createdAt,
      updatedAt: doneAt,
      statusHistory: [
        { status: 'new', at: createdAt, by: 'Customer' },
        { status: 'accepted', at: daysAgo(5, 11, 30), by: staff[1].name },
        { status: 'packed', at: daysAgo(5, 12, 15), by: staff[1].name },
        { status: 'ready', at: daysAgo(5, 13, 0), by: staff[1].name },
        { status: 'completed', at: doneAt, by: staff[1].name, note: 'Picked up & paid at counter' },
      ],
    });
  }

  return {
    version: 2,
    suppliers,
    products,
    variants,
    movements,
    orders,
    staff,
    nextReceiptSeq: receiptSeq,
    nextDeliverySeq: deliverySeq,
    nextOrderSeq: orderSeq,
  };
}
