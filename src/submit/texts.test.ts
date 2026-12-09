import { describe, expect, it } from 'vitest';
import { splitBatches } from './batches';
import { albumName, fileNameOut, formatDate, mailBody, mailSubject, mailtoUrl } from './texts';

describe('texts', () => {
  it('formats the date as dd-mm-yy', () => {
    expect(formatDate(new Date(2026, 11, 9))).toBe('09-12-26');
    expect(formatDate(new Date(2031, 0, 31))).toBe('31-01-31');
  });
  it('names the album, the file and the subject', () => {
    expect(albumName('Ofertas Diciembre', '09-12-26')).toBe('Ofertas Diciembre - 09-12-26');
    expect(fileNameOut('Ofertas Diciembre')).toBe('Ofertas Diciembre - Finalizado.xlsx');
    expect(mailSubject('Ofertas Diciembre')).toBe('Ofertas Diciembre - Finalizado');
  });
  it('writes the body with and without a link', () => {
    expect(mailBody('https://photos.app.goo.gl/abc')).toBe('Hola, adjunto el relevamiento.\n\nFotos: https://photos.app.goo.gl/abc');
    expect(mailBody('')).toBe('Hola, adjunto el relevamiento.');
    expect(mailBody('  ')).toBe('Hola, adjunto el relevamiento.');
  });
  it('encodes the mailto URL', () => {
    const url = mailtoUrl('A & B - Finalizado', 'Hola\n\nFotos: https://x.y/?a=1&b=2');
    expect(url).toBe('mailto:?subject=A%20%26%20B%20-%20Finalizado&body=Hola%0A%0AFotos%3A%20https%3A%2F%2Fx.y%2F%3Fa%3D1%26b%3D2');
    const q = new URLSearchParams(url.slice('mailto:?'.length));
    expect(q.get('subject')).toBe('A & B - Finalizado');
    expect(q.get('body')).toBe('Hola\n\nFotos: https://x.y/?a=1&b=2');
  });
});

describe('splitBatches', () => {
  it('splits 45 photos into 20, 20 and 5', () => {
    const photos = Array.from({ length: 45 }, (_, i) => i);
    expect(splitBatches(photos).map((b) => b.length)).toEqual([20, 20, 5]);
    expect(splitBatches([]).length).toBe(0);
  });
});
