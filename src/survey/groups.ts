import type { Product } from '../excel/reader';

export interface Group {
  /** Empty for the single ungrouped group and for products without category among categorised ones. */
  category: string;
  products: Product[];
}

/** Consecutive products sharing a category form a group, so the Excel order is kept. */
export function groupByCategory(products: Product[]): Group[] {
  const groups: Group[] = [];
  for (const p of products) {
    const category = p.category.trim();
    const last = groups[groups.length - 1];
    if (last && last.category === category) last.products.push(p);
    else groups.push({ category, products: [p] });
  }
  return groups;
}

/** The list has no category headers when no product has one. */
export const isUngrouped = (groups: Group[]): boolean => groups.every((g) => g.category === '');
