export const BATCH_SIZE = 20;

/** Splits a list into consecutive chunks of at most `size`. */
export function splitBatches<T>(items: T[], size: number = BATCH_SIZE): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
