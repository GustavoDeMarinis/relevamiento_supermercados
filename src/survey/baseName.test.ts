import { describe, expect, it } from 'vitest';
import { baseName } from './baseName';

describe('baseName', () => {
  it.each([
    ['Ofertas Diciembre.xlsx', 'Ofertas Diciembre'],
    ['Ofertas Diciembre - Finalizado.xlsx', 'Ofertas Diciembre'],
    ['Ofertas Diciembre', 'Ofertas Diciembre'],
    ['A - Finalizado - Finalizado.xlsx', 'A - Finalizado'],
  ])('%s -> %s', (input, want) => {
    expect(baseName(input)).toBe(want);
  });
});
