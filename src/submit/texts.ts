const two = (n: number) => String(n).padStart(2, '0');

/** `dd-mm-yy`, in the phone's local time. */
export function formatDate(d: Date): string {
  return `${two(d.getDate())}-${two(d.getMonth() + 1)}-${two(d.getFullYear() % 100)}`;
}

export const albumName = (name: string, date: string) => `${name} - ${date}`;

export const fileNameOut = (name: string) => `${name} - Finalizado.xlsx`;

export const mailSubject = (name: string) => `${name} - Finalizado`;

export function mailBody(link: string): string {
  const l = link.trim();
  return l === ''
    ? 'Buenos días. Adjunto la lista de ofertas correspondiente a esta semana.\n\nSaludos!'
    : `Buenos días. Adjunto la lista de ofertas y el link con las fotos correspondientes a esta semana.\nLink: ${l}\n\nSaludos!`;
}

/** Recipients go before `?`, comma-separated; none keeps `mailto:?…`. */
export function mailtoUrl(to: string[], subject: string, body: string): string {
  const list = to.map((a) => encodeURIComponent(a).replace(/%40/g, '@')).join(',');
  return `mailto:${list}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
