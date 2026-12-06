import type { Product } from '../excel/reader';

const INVALID = /[/\\:*?"<>|\u0000-\u001f]/g;

/** `<name>.jpg` for every product row: invalid characters become `-`, duplicates get ` (2)`, ` (3)`… */
export function photoFileNames(products: Pick<Product, 'row' | 'name' | 'code'>[]): Map<number, string> {
  const used = new Map<string, number>();
  const out = new Map<number, string>();
  for (const p of products) {
    const base = p.name.replace(/ /g, ' ').replace(INVALID, '-').trim() || p.code || String(p.row);
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    out.set(p.row, `${n === 1 ? base : `${base} (${n})`}.jpg`);
  }
  return out;
}
