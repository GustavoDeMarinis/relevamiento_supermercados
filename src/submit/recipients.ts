import { get, set } from 'idb-keyval';

/** Key kept across surveys: createSurvey must not wipe it. */
export const RECIPIENTS_KEY = 'recipients';

/** One address per line; commas and spaces also split. No format validation. */
export function parseRecipients(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => s !== '');
}

export async function loadRecipients(): Promise<string[]> {
  return (await get<string[]>(RECIPIENTS_KEY)) ?? [];
}

export const saveRecipients = (list: string[]) => set(RECIPIENTS_KEY, list);
