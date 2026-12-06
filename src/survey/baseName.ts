/** File name without `.xlsx` and without a trailing ` - Finalizado`. */
export function baseName(fileName: string): string {
  return fileName.replace(/\.xlsx$/i, '').replace(/ - Finalizado$/i, '').trim();
}
