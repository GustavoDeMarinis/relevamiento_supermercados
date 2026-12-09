import type { Edit } from '../excel/patcher';
import type { Product, RestoredValue } from '../excel/reader';
import { EMPTY_ENTRY, type Entries } from '../survey/store';

/** The number a typed price stands for, or null when it is empty or not a number. */
function priceValue(text: string): number | null {
  if (text.trim() === '') return null;
  const n = Number(text.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/**
 * The cells to write: only the rows (and, in each row, only the cells) whose price, A or F
 * differ from what the loaded file had. `original` holds the file's values as read when it
 * was loaded; a product without an entry there had nothing.
 */
export function buildEdits(products: Product[], original: Map<number, RestoredValue>, entries: Entries): Edit[] {
  const edits: Edit[] = [];
  for (const p of products) {
    const now = entries[p.row] ?? EMPTY_ENTRY;
    const was = original.get(p.row) ?? { price: '', offer: false, photo: false };
    const price = priceValue(now.price);
    const edit: Edit = { row: p.row };
    if (price !== priceValue(was.price)) edit.price = price;
    if (now.offer !== was.offer) edit.offer = now.offer;
    // A photo kept from a Finalizado (`missing`) still counts as F.
    const photo = now.photo !== 'none';
    if (photo !== was.photo) edit.photo = photo;
    if (edit.price !== undefined || edit.offer !== undefined || edit.photo !== undefined) edits.push(edit);
  }
  return edits;
}
