import { describe, expect, it } from 'vitest';
import { splitBatches } from './batches';
import { parseRecipients } from './recipients';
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
    expect(mailBody('https://photos.app.goo.gl/abc')).toBe(
      'Buenos días. Adjunto la lista de ofertas y el link con las fotos correspondientes a esta semana.\nLink: https://photos.app.goo.gl/abc\n\nSaludos!',
    );
    const without = 'Buenos días. Adjunto la lista de ofertas correspondiente a esta semana.\n\nSaludos!';
    expect(mailBody('')).toBe(without);
    expect(mailBody('  ')).toBe(without);
  });
  it('encodes the mailto URL', () => {
    const url = mailtoUrl([], 'A & B - Finalizado', 'Hola\n\nFotos: https://x.y/?a=1&b=2');
    expect(url).toBe('mailto:?subject=A%20%26%20B%20-%20Finalizado&body=Hola%0A%0AFotos%3A%20https%3A%2F%2Fx.y%2F%3Fa%3D1%26b%3D2');
    const q = new URLSearchParams(url.slice('mailto:?'.length));
    expect(q.get('subject')).toBe('A & B - Finalizado');
    expect(q.get('body')).toBe('Hola\n\nFotos: https://x.y/?a=1&b=2');
  });
  it('puts the recipients before the question mark', () => {
    const url = mailtoUrl(['a@ejemplo.com', 'b@ejemplo.com'], 'S', 'B');
    expect(url).toBe('mailto:a@ejemplo.com,b@ejemplo.com?subject=S&body=B');
  });
  it('parses recipients by lines, commas and spaces', () => {
    expect(parseRecipients('a@ejemplo.com\n  b@ejemplo.com ,c@ejemplo.com\n\n d@ejemplo.com e@ejemplo.com,,')).toEqual([
      'a@ejemplo.com',
      'b@ejemplo.com',
      'c@ejemplo.com',
      'd@ejemplo.com',
      'e@ejemplo.com',
    ]);
    expect(parseRecipients(' \n , ')).toEqual([]);
  });
});

describe('splitBatches', () => {
  const photos = (n: number) => Array.from({ length: n }, (_, i) => i);
  it('splits 38 photos into 10, 10, 10 and 8', () => {
    expect(splitBatches(photos(38)).map((b) => b.length)).toEqual([10, 10, 10, 8]);
  });
  it('keeps 10 photos in one batch and 0 in none', () => {
    expect(splitBatches(photos(10)).map((b) => b.length)).toEqual([10]);
    expect(splitBatches([]).length).toBe(0);
  });
});
