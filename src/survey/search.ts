import type { Product } from '../excel/reader';

/** Lowercase, accents stripped, whitespace collapsed. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when the (already normalised) query is a substring of the name, code or EAN. An empty query matches all. */
export function matches(product: Pick<Product, 'name' | 'code' | 'ean'>, query: string): boolean {
  const q = normalize(query);
  if (q === '') return true;
  return [product.name, product.code, product.ean].some((field) => normalize(field).includes(q));
}
