/**
 * Keeps what can be a price while typing: comma becomes dot, anything but digits and one
 * dot is dropped, at most 2 decimals.
 */
export function normalizePrice(input: string): string {
  const cleaned = input.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const dot = cleaned.indexOf('.');
  if (dot < 0) return cleaned;
  const whole = cleaned.slice(0, dot);
  const decimals = cleaned.slice(dot + 1).replace(/\./g, '').slice(0, 2);
  return `${whole}.${decimals}`;
}
