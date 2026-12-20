import { clear, del, get, keys, set, setMany, update } from 'idb-keyval';
import type { ParsedSurvey, Product } from '../excel/reader';
import { baseName } from './baseName';

export type PhotoState = 'none' | 'local' | 'missing';

export interface Entry {
  /** Typed text, already normalised. */
  price: string;
  offer: boolean;
  photo: PhotoState;
}

export type Entries = Record<number, Entry>;

export interface SurveyRecord {
  fileName: string;
  baseName: string;
  /** The original file, kept so the submit can patch it. */
  bytes: ArrayBuffer;
  products: Product[];
  restoredCount: number;
}

export interface LoadedSurvey {
  survey: SurveyRecord;
  entries: Entries;
  bannerClosed: boolean;
  /** Names of the categories she marked as completed. */
  completed: string[];
}

export const EMPTY_ENTRY: Entry = { price: '', offer: false, photo: 'none' };

const photoKey = (row: number) => `photo:${row}`;

export async function loadSurvey(): Promise<LoadedSurvey | null> {
  const survey = await get<SurveyRecord>('survey');
  if (!survey) return null;
  const entries = (await get<Entries>('entries')) ?? {};
  const bannerClosed = (await get<boolean>('bannerClosed')) ?? false;
  const completed = (await get<string[]>('completed')) ?? [];
  return { survey, entries, bannerClosed, completed };
}

/** Replaces everything (previous survey, entries and photos) with the freshly read file. */
export async function createSurvey(file: { name: string; bytes: ArrayBuffer }, parsed: ParsedSurvey): Promise<LoadedSurvey> {
  const survey: SurveyRecord = {
    fileName: file.name,
    baseName: baseName(file.name),
    bytes: file.bytes,
    products: parsed.products,
    restoredCount: parsed.restoredCount,
  };
  const entries: Entries = {};
  for (const [row, v] of parsed.values) {
    entries[row] = { price: v.price, offer: v.offer, photo: v.photo ? 'missing' : 'none' };
  }
  // The recipients belong to her phone, not to a survey.
  const recipients = await get<string[]>('recipients');
  await clear();
  if (recipients) await set('recipients', recipients);
  await setMany([
    ['survey', survey],
    ['entries', entries],
  ]);
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    // Not critical: the data is still stored, just evictable.
  }
  return { survey, entries, bannerClosed: false, completed: [] };
}

/** Counts every save of an entry or a photo, so the submit can tell if anything changed after a download. */
async function bumpRevision(): Promise<void> {
  await update<number>('revision', (n) => (n ?? 0) + 1);
}

export async function loadRevision(): Promise<number> {
  return (await get<number>('revision')) ?? 0;
}

export async function saveEntry(row: number, entry: Entry): Promise<void> {
  await update<Entries>('entries', (cur) => ({ ...(cur ?? {}), [row]: entry }));
  await bumpRevision();
}

export async function savePhoto(row: number, blob: Blob): Promise<void> {
  await set(photoKey(row), blob);
  await bumpRevision();
}

export async function loadPhoto(row: number): Promise<Blob | undefined> {
  return get<Blob>(photoKey(row));
}

export async function deletePhoto(row: number): Promise<void> {
  await del(photoKey(row));
  await bumpRevision();
}

export async function photoCount(): Promise<number> {
  return (await keys()).filter((k) => typeof k === 'string' && k.startsWith('photo:')).length;
}

export async function closeBanner(): Promise<void> {
  await set('bannerClosed', true);
}

export async function saveCompleted(names: string[]): Promise<void> {
  await set('completed', names);
}
