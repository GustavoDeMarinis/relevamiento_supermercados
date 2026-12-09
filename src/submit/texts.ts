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
  return `Hola, adjunto el relevamiento.${l === '' ? '' : `\n\nFotos: ${l}`}`;
}

export function mailtoUrl(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
