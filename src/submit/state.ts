import { get, set } from 'idb-keyval';

export type Step = 1 | 2 | 3;

export interface SubmitState {
  step: Step;
  /** `dd-mm-yy` of the day the wizard was first opened. */
  date: string;
  /** Survey revision at the last download; null when not downloaded (or the download is outdated). */
  downloadedRevision: number | null;
  /** The notice "Hubo cambios después de descargar" is showing. */
  changed: boolean;
  copied: boolean;
  shared: boolean;
  /** Indexes of the batches already shared. */
  batches: number[];
  /** "Descargar fotos" was used. */
  photosDownloaded: boolean;
  link: string;
  gmailOpened: boolean;
  done: boolean;
}

const KEY = 'submit';

export const freshState = (date: string): SubmitState => ({
  step: 1,
  date,
  downloadedRevision: null,
  changed: false,
  copied: false,
  shared: false,
  batches: [],
  photosDownloaded: false,
  link: '',
  gmailOpened: false,
  done: false,
});

/** Saved states from before 0009 had `batches: null` ("all at once"); they load as no batch shared. */
export const loadSubmit = async (): Promise<SubmitState | undefined> => {
  const saved = await get<Omit<SubmitState, 'batches' | 'photosDownloaded'> & { batches: number[] | null; photosDownloaded?: boolean }>(KEY);
  return saved && { ...saved, batches: saved.batches ?? [], photosDownloaded: saved.photosDownloaded ?? false };
};
export const saveSubmit = (s: SubmitState) => set(KEY, s);

/** Back to step 1 after a change made since the download; copied name, shared photos and link stay. */
export function afterChanges(s: SubmitState, revision: number): SubmitState {
  if (s.done || s.downloadedRevision === null || s.downloadedRevision === revision) return s;
  return { ...s, step: 1, downloadedRevision: null, changed: true, gmailOpened: false };
}

/** "Enviar de nuevo": starts over at step 1 keeping the date and the link. */
export const restart = (s: SubmitState): SubmitState => ({ ...freshState(s.date), link: s.link });
