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
  /** null: sharing all photos at once; otherwise the indexes of the batches already shared. */
  batches: number[] | null;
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
  batches: null,
  link: '',
  gmailOpened: false,
  done: false,
});

export const loadSubmit = () => get<SubmitState>(KEY);
export const saveSubmit = (s: SubmitState) => set(KEY, s);

/** Back to step 1 after a change made since the download; copied name, shared photos and link stay. */
export function afterChanges(s: SubmitState, revision: number): SubmitState {
  if (s.done || s.downloadedRevision === null || s.downloadedRevision === revision) return s;
  return { ...s, step: 1, downloadedRevision: null, changed: true, gmailOpened: false };
}

/** "Enviar de nuevo": starts over at step 1 keeping the date and the link. */
export const restart = (s: SubmitState): SubmitState => ({ ...freshState(s.date), link: s.link });
