import { describe, expect, it } from 'vitest';
import { matches, normalize } from './search';

const p = (name: string, code = '1001', ean = '7790000000017') => ({ name, code, ean });

describe('search', () => {
  it('normalizes case, accents and spaces', () => {
    expect(normalize('  CAFÉ   Molido ')).toBe('cafe molido');
  });
  it('matches ignoring case', () => expect(matches(p('ACEITE GIRASOL'), 'aceite')).toBe(true));
  it('matches ignoring accents', () => {
    expect(matches(p('CAFÉ MOLIDO'), 'cafe')).toBe(true);
    expect(matches(p('CAFE MOLIDO'), 'café')).toBe(true);
  });
  it('matches code and partial EAN', () => {
    expect(matches(p('X', '1234', '7790000000017'), '1234')).toBe(true);
    expect(matches(p('X', '1234', '7790000000017'), '000000001')).toBe(true);
  });
  it('matches nothing for an unknown text', () => expect(matches(p('ACEITE'), 'xyz')).toBe(false));
  it('matches everything for an empty query', () => {
    expect(matches(p('ACEITE'), '')).toBe(true);
    expect(matches(p('ACEITE'), '   ')).toBe(true);
  });
});
