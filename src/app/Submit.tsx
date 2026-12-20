import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { patchWorkbook } from '../excel/patcher';
import { readSurvey } from '../excel/reader';
import { buildEdits } from '../submit/edits';
import { BATCH_SIZE, splitBatches } from '../submit/batches';
import { afterChanges, freshState, loadSubmit, restart, saveSubmit, type SubmitState } from '../submit/state';
import { loadRecipients, parseRecipients, saveRecipients } from '../submit/recipients';
import { albumName, fileNameOut, formatDate, mailBody, mailSubject, mailtoUrl } from '../submit/texts';
import { loadPhoto, loadRevision, type Entries, type SurveyRecord } from '../survey/store';
import { Icon } from './icons';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type SubmitOverlay = 'missing' | 'sent' | 'recipients' | null;

interface Props {
  survey: SurveyRecord;
  entries: Entries;
  /** Photo file names by sheet row. */
  names: Map<number, string>;
  overlay: SubmitOverlay;
  onClose(): void;
  onOpenOverlay(kind: 'missing' | 'sent' | 'recipients'): void;
  onCloseOverlay(): void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Wraps a part of a view that has its own state in the boards. */
function Scene({ name, children }: { name?: string | undefined; children: ComponentChildren }) {
  return (
    <div class="contents" data-ui-screen={name}>
      {children}
    </div>
  );
}

type ShareResult = { kind: 'ok' | 'abort' } | { kind: 'refused'; error: string };

async function tryShare(files: File[]): Promise<ShareResult> {
  try {
    if (typeof navigator.share !== 'function') return { kind: 'refused', error: 'share' };
    if (!navigator.canShare?.({ files })) return { kind: 'refused', error: 'canShare' };
    await navigator.share({ files });
    return { kind: 'ok' };
  } catch (e) {
    if (e instanceof DOMException || e instanceof Error) {
      return e.name === 'AbortError' ? { kind: 'abort' } : { kind: 'refused', error: e.name };
    }
    return { kind: 'refused', error: 'Error' };
  }
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function Submit({ survey, entries, names, overlay, onClose, onOpenOverlay, onCloseOverlay }: Props) {
  const [st, setSt] = useState<SubmitState | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [savingPhotos, setSavingPhotos] = useState(false);
  const [recipients, setRecipients] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const stRef = useRef<SubmitState | null>(null);
  const filesPromise = useRef<Promise<File[]> | null>(null);
  const downloadUrl = useRef<string | null>(null);
  const wentAway = useRef(false);

  const update = (patch: Partial<SubmitState>) => {
    if (!stRef.current) return;
    const next = { ...stRef.current, ...patch };
    stRef.current = next;
    setSt(next);
    void saveSubmit(next);
  };

  // Open: resume the saved state; if anything changed since the download, back to step 1.
  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadSubmit(), loadRevision()]).then(([saved, revision]) => {
      if (cancelled) return;
      const next = afterChanges(saved ?? freshState(formatDate(new Date())), revision);
      stRef.current = next;
      setSt(next);
      void saveSubmit(next);
    });
    return () => {
      cancelled = true;
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
    };
  }, []);

  useEffect(() => {
    void loadRecipients().then(setRecipients);
  }, []);

  const step = st?.step ?? 1;

  // Coming back from the mail app asks whether the mail was sent.
  useEffect(() => {
    if (step !== 3) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        wentAway.current = stRef.current?.gmailOpened === true && !stRef.current.done;
      } else if (wentAway.current) {
        wentAway.current = false;
        onOpenOverlay('sent');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [step, onOpenOverlay]);

  // Photos in the app, in sheet order.
  const photoRows = survey.products.filter((p) => entries[p.row]?.photo === 'local').map((p) => p.row);
  const missing = survey.products.filter((p) => entries[p.row]?.photo === 'missing');

  const loadFiles = (): Promise<File[]> => {
    filesPromise.current ??= Promise.all(
      photoRows.map(async (row) => {
        const blob = await loadPhoto(row);
        return blob ? new File([blob], names.get(row) ?? `${row}.jpg`, { type: 'image/jpeg' }) : null;
      }),
    ).then((files) => files.filter((f): f is File => f !== null));
    return filesPromise.current;
  };
  // Ready before she taps "Compartir": the share sheet needs the tap's activation.
  useEffect(() => {
    if (step === 2) void loadFiles();
  }, [step]);

  if (!st) return <div class="screen wiz" data-ui-screen="submit:loading" />;

  const name = survey.baseName;
  const out = fileNameOut(name);
  const link = st.link.trim();
  const subject = mailSubject(name);
  const mailto = mailtoUrl(recipients, subject, mailBody(link));
  const downloaded = st.downloadedRevision !== null;
  const prices = Object.values(entries).filter((e) => e.price.trim() !== '').length;
  const offers = Object.values(entries).filter((e) => e.offer).length;
  const photos = Object.values(entries).filter((e) => e.photo !== 'none').length;
  const batches = splitBatches(photoRows);
  const albumReady = st.copied && st.shared && link !== '';

  const download = async () => {
    setBusy(true);
    setDownloadError(false);
    try {
      const revision = await loadRevision();
      const original = (await readSurvey(survey.bytes)).values;
      const bytes = await patchWorkbook(survey.bytes, buildEdits(survey.products, original, entries));
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: XLSX_MIME }));
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      downloadUrl.current = url;
      const a = document.createElement('a');
      a.href = url;
      a.download = out;
      document.body.appendChild(a);
      a.click();
      a.remove();
      update({ downloadedRevision: revision, changed: false });
    } catch {
      setDownloadError(true);
    } finally {
      setBusy(false);
    }
  };

  const copyName = async () => {
    try {
      await navigator.clipboard.writeText(albumName(name, st.date));
      update({ copied: true });
    } catch {
      // She can still select the name by hand.
    }
  };

  const shareBatch = async (i: number) => {
    const files = splitBatches(await loadFiles())[i];
    if (!files) return;
    const result = await tryShare(files);
    if (result.kind === 'refused') setShareError(result.error);
    if (result.kind !== 'ok') return;
    setShareError(null);
    const done = [...new Set([...(stRef.current?.batches ?? []), i])];
    update({ batches: done, shared: done.length === batches.length });
  };

  // One download per photo, with a short pause so Chrome doesn't drop any.
  const downloadPhotos = async () => {
    setSavingPhotos(true);
    try {
      for (const file of await loadFiles()) {
        const url = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        await sleep(400);
      }
      update({ photosDownloaded: true });
    } finally {
      setSavingPhotos(false);
    }
  };

  const paste = async () => {
    try {
      update({ link: (await navigator.clipboard.readText()).trim() });
    } catch {
      // Clipboard reading can be refused; the field still takes a long-press paste.
    }
  };

  const editRecipients = () => {
    setDraft(recipients.join('\n'));
    onOpenOverlay('recipients');
  };

  const saveDraft = () => {
    const list = parseRecipients(draft);
    setRecipients(list);
    void saveRecipients(list);
    onCloseOverlay();
  };

  const openMail = () => {
    wentAway.current = false;
    update({ gmailOpened: true });
  };

  const screen = st.done
    ? 'submit:done'
    : overlay === 'sent'
      ? 'submit:sent'
      : overlay === 'recipients'
        ? 'submit:recipients'
        : overlay === 'missing'
        ? 'submit:album-missing-list'
        : step === 1
          ? 'submit:excel'
          : step === 2
            ? albumReady
              ? 'submit:album-done'
              : 'submit:album'
            : 'submit:mail';

  const stepNames = ['Excel', 'Fotos', 'Mail'];
  const current = st.done ? 4 : step;

  const checkNum = (done: boolean, n: number) => (
    <span class={done ? 'sub-num sub-num-done' : 'sub-num'} data-ui={done ? 'sub-num-done' : 'sub-num'}>
      {done ? <Icon name="check" size={16} /> : n}
    </span>
  );

  const body1 = (
    <div class="wiz-body" data-ui="wiz-body">
      {st.changed && !downloaded && (
            <Scene name="submit:excel-changed">
              <div class="banner" data-ui="changed-banner">
                <Icon name="info" size={22} />
                <p data-ui="changed-text">Hubo cambios después de descargar. Volvé a descargar el Excel para mandar la versión nueva.</p>
              </div>
            </Scene>
          )}
      <p class="wiz-title" data-ui="wiz-title">
        Guardá el Excel
      </p>
      <p class="wiz-text" data-ui="wiz-text">
        Se guarda en Descargas. En el paso 3 lo adjuntás al mail.
      </p>
      {downloadError && (
        <div class="banner banner-error" data-ui="banner-error">
          <Icon name="info" size={22} />
          <p data-ui="banner-error-text">No se pudo preparar el Excel. Probá de nuevo.</p>
        </div>
      )}
      {downloaded ? (
        <Scene name="submit:excel-done">
          <div class="card" data-ui="file-card">
            <div class="card-row">
              <span class="card-name" data-ui="file-name">
                {out}
              </span>
            </div>
            <span class="ok" data-ui="download-ok">
              <Icon name="check" size={20} />
              Guardado en Descargas
            </span>
          </div>
          <button class="btn btn-wide" data-ui="download-again" disabled={busy} onClick={() => void download()}>
            <Icon name="download" />
            Descargar de nuevo
          </button>
        </Scene>
      ) : (
        <>
          <div class="card" data-ui="file-card">
            <div class="card-row">
              <span class="card-name" data-ui="file-name">
                {out}
              </span>
            </div>
            <span class="card-sub" data-ui="file-summary">
              {plural(prices, 'precio', 'precios')} · {plural(offers, 'oferta', 'ofertas')} · {plural(photos, 'foto', 'fotos')}
            </span>
          </div>
          <button class="btn btn-primary btn-wide" data-ui="download" disabled={busy} onClick={() => void download()}>
            <Icon name="download" />
            Descargar Excel
          </button>
        </>
      )}
    </div>
  );

  const linkStep = (n: number, done: boolean) => (
    <div class="sub-step" data-ui="sub-step">
      {checkNum(done, n)}
      <div class="sub-main">
        <p class="sub-title" data-ui="sub-title">
          Pegá el link del álbum
        </p>
        <div class="card-row">
          <label class="link-field" data-ui="link-field">
            <Icon name="clip" size={20} />
            <input
              class="link-input"
              data-ui="link-input"
              placeholder="Link del álbum"
              aria-label="Link del álbum"
              value={st.link}
              onInput={(e) => update({ link: e.currentTarget.value })}
            />
          </label>
          <button class="btn" data-ui="paste" onClick={() => void paste()}>
            Pegar
          </button>
        </div>
      </div>
    </div>
  );

  const batchBlock = (
    <div class="batch" data-ui="batches">
      <p class="wiz-text" data-ui="batch-text">
        Compartilas de a 10. En cada tanda elegí Google Fotos.
      </p>
      {batches.map((b, i) => {
        const from = i * BATCH_SIZE + 1;
        const to = from + b.length - 1;
        const label = from === to ? `Foto ${from}` : `Fotos ${from} a ${to}`;
        return st.batches.includes(i) ? (
          <button key={i} class="btn btn-wide btn-done" data-ui="batch-done" onClick={() => void shareBatch(i)}>
            {label}
            <Icon name="check" size={20} />
          </button>
        ) : (
          <button key={i} class="btn btn-wide btn-primary" data-ui="batch" onClick={() => void shareBatch(i)}>
            {label}
            <Icon name="share" size={20} />
          </button>
        );
      })}
    </div>
  );

  const downloadBlock = st.photosDownloaded ? (
    <Scene name="submit:album-downloaded">
      <span class="ok" data-ui="download-ok">
        <Icon name="check" size={20} />
        {plural(photoRows.length, 'foto guardada', 'fotos guardadas')} en Descargas
      </span>
      <button class="btn btn-wide" data-ui="download-again" disabled={savingPhotos} onClick={() => void downloadPhotos()}>
        <Icon name="download" />
        Descargar de nuevo
      </button>
      <p class="wiz-text" data-ui="download-saved-hint">
        En Google Fotos están en Biblioteca → Download.
      </p>
    </Scene>
  ) : (
    <>
      <button class="btn btn-wide" data-ui="download-photos" disabled={savingPhotos} onClick={() => void downloadPhotos()}>
        <Icon name="download" />
        Descargar fotos
      </button>
      <p class="wiz-text" data-ui="download-hint">
        Guarda una copia de cada foto en Descargas del teléfono.
      </p>
    </>
  );

  const body2 = (
    <div class="wiz-body" data-ui="wiz-body">
          {missing.length > 0 && (
            <Scene name="submit:album-missing">
              <div class="banner" data-ui="missing-banner">
                <Icon name="info" size={22} />
                <p data-ui="missing-text">
                  {missing.length === 1
                    ? '1 producto tiene F pero la foto no está en la app.'
                    : `${missing.length} productos tienen F pero la foto no está en la app.`}
                </p>
                <button class="btn btn-link" data-ui="missing-see" onClick={() => onOpenOverlay('missing')}>
                  Ver
                </button>
              </div>
            </Scene>
          )}
      {photoRows.length === 0 ? (
        <>
          <Scene name="submit:album-empty">
            <div class="card" data-ui="no-photos">
              <p class="wiz-text" data-ui="no-photos-text">
                No hay fotos para compartir. Podés seguir al paso 3.
              </p>
            </div>
          </Scene>
          {linkStep(1, link !== '')}
        </>
      ) : (
        <>
          <div class="sub-step" data-ui="sub-step">
            {checkNum(st.copied, 1)}
            <div class="sub-main">
              <p class="sub-title" data-ui="sub-title">
                Copiá el nombre del álbum
              </p>
              <div class="copy-box" data-ui="album-name">
                <span class="copy-text" data-ui="album-text">
                  {albumName(name, st.date)}
                </span>
                {st.copied ? (
                  <button class="chip chip-done" data-ui="copy-done" onClick={() => void copyName()}>
                    <Icon name="check" size={18} />
                    Copiado
                  </button>
                ) : (
                  <button class="chip" data-ui="copy" onClick={() => void copyName()}>
                    <Icon name="copy" size={18} />
                    Copiar
                  </button>
                )}
              </div>
            </div>
          </div>
          {shareError !== null && (
            <Scene name="submit:album-share-error">
              <div class="banner banner-error" data-ui="share-error">
                <Icon name="info" size={22} />
                <p class="share-err" data-ui="share-error-text">
                  Android no abrió el menú para compartir. Probá de nuevo o usá “Descargar fotos”.
                  <br />
                  <span class="err-code" data-ui="share-error-code">
                    {shareError}
                  </span>
                </p>
              </div>
            </Scene>
          )}
          <div class="sub-step" data-ui="sub-step">
            {checkNum(st.shared, 2)}
            <div class="sub-main">
              <p class="sub-title" data-ui="sub-title">
                Compartí las fotos
              </p>
              {st.shared ? (
                <>
                  <span class="ok" data-ui="share-ok">
                    <Icon name="check" size={20} />
                    {plural(photoRows.length, 'foto compartida', 'fotos compartidas')}
                  </span>
                  <button class="btn btn-wide" data-ui="share-again" onClick={() => update({ shared: false, batches: [] })}>
                    <Icon name="share" />
                    Compartir de nuevo
                  </button>
                </>
              ) : batches.length > 1 ? (
                batchBlock
              ) : (
                <>
                  <button class="btn btn-primary btn-wide" data-ui="share" onClick={() => void shareBatch(0)}>
                    <Icon name="share" />
                    {`Compartir ${plural(photoRows.length, 'foto', 'fotos')}`}
                  </button>
                  <p class="wiz-text" data-ui="share-hint">
                    Elegí Google Fotos y las sube todas.
                  </p>
                </>
              )}
              {downloadBlock}
            </div>
          </div>
          {linkStep(3, link !== '')}
        </>
      )}
    </div>
  );

  const body3 = (
    <div class="wiz-body" data-ui="wiz-body">
      <p class="wiz-title" data-ui="wiz-title">
        Mandá el mail
      </p>
      <Scene name={recipients.length === 0 ? 'submit:mail-noto' : undefined}>
        <div class="card" data-ui="to-card">
          {recipients.length === 0 ? (
            <>
              <span class="mail-label" data-ui="to-label">
                Para
              </span>
              <p class="wiz-text" data-ui="to-empty-text">
                Cargá una vez a quién se manda y queda guardado en el teléfono.
              </p>
              <button class="btn btn-wide" data-ui="to-add" onClick={editRecipients}>
                Agregar destinatarios
              </button>
            </>
          ) : (
            <>
              <div class="to-head">
                <span class="mail-label" data-ui="to-label">
                  Para
                </span>
                <button class="btn btn-link to-edit" data-ui="to-edit" onClick={editRecipients}>
                  Cambiar
                </button>
              </div>
              <div class="to-list" data-ui="to-list">
                {recipients.map((a, i) => (
                  <span key={a} class="to-item" data-ui={i === 0 ? 'to-item' : undefined}>
                    {a}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </Scene>
      <Scene name={link === '' ? 'submit:mail-nolink' : undefined}>
        <div class="card" data-ui="mail-card">
          <span class="mail-label" data-ui="mail-label">
            Asunto
          </span>
          <span class="mail-value" data-ui="mail-subject">
            {subject}
          </span>
          <span class="mail-label">Mensaje</span>
          <span class="mail-value" data-ui="mail-body">
            {mailBody(link)}
          </span>
        </div>
      </Scene>
      <div class="card" data-ui="attach-card">
        <span class="mail-label" data-ui="attach-label">
          Adjuntá desde Descargas
        </span>
        <div class="card-row">
          <Icon name="file" size={20} />
          <span class="card-name" data-ui="attach-name">
            {out}
          </span>
        </div>
      </div>
      <p class="wiz-text" data-ui="wiz-text">
        En el mail adjuntás el Excel con el clip y lo mandás.
      </p>
      <a class="btn btn-primary btn-wide" data-ui="open-gmail" href={mailto} onClick={openMail}>
        <Icon name="mail" />
        Abrir el mail
      </a>
    </div>
  );

  return (
    <div class="screen wiz" data-ui-screen={screen}>
      <div class="header" data-ui="wiz-header">
        <button class="icon-btn" data-ui="wiz-close" aria-label="Volver a la lista" onClick={onClose}>
          <Icon name="back" />
        </button>
        <div class="h-text">
          <span class="h-title" data-ui="wiz-title-bar">
            Enviar relevamiento
          </span>
          <span class="h-sub" data-ui="wiz-step-text">
            {st.done ? 'Enviado' : `Paso ${step} de 3`}
          </span>
        </div>
      </div>
      <div class="wiz-steps" data-ui="wiz-steps">
        {stepNames.map((label, i) => {
          const state = i + 1 < current ? 'done' : i + 1 === current ? 'current' : 'next';
          return (
            <div key={label} class={state === 'next' ? 'wiz-step' : `wiz-step wiz-step-${state}`} data-ui={state === 'current' ? 'wiz-step-current' : 'wiz-step'}>
              <div class="wiz-bar" data-ui="wiz-bar" />
              {label}
            </div>
          );
        })}
      </div>

      {st.done ? (
        <>
          <div class="done-wrap" data-ui="done">
            <span class="done-icon" data-ui="done-icon">
              <Icon name="check" size={40} />
            </span>
            <p class="start-title" data-ui="done-title">
              ¡Listo!
            </p>
            <p class="start-text" data-ui="done-text">
              El relevamiento queda guardado hasta que cargues otro Excel.
            </p>
          </div>
          <div class="wiz-foot wiz-foot-stack" data-ui="wiz-foot">
            <button class="btn btn-primary" data-ui="done-back" onClick={onClose}>
              Volver a la lista
            </button>
            <button
              class="btn"
              data-ui="done-restart"
              onClick={() => {
                if (stRef.current) update(restart(stRef.current));
              }}
            >
              Enviar de nuevo
            </button>
          </div>
        </>
      ) : (
        <>
          {step === 1 ? body1 : step === 2 ? body2 : body3}
          <div class="wiz-foot" data-ui="wiz-foot">
            {step > 1 && (
              <button class="btn" data-ui="wiz-back" onClick={() => update({ step: (step - 1) as 1 | 2 })}>
                Anterior
              </button>
            )}
            {step === 1 && (
              <button
                class="btn btn-primary"
                data-ui={downloaded ? 'wiz-next' : 'wiz-next-disabled'}
                disabled={!downloaded}
                onClick={() => update({ step: 2 })}
              >
                Siguiente
              </button>
            )}
            {step === 2 && (
              <button class="btn btn-primary" data-ui="wiz-next" onClick={() => update({ step: 3 })}>
                {link === '' ? 'Seguir sin link' : 'Siguiente'}
              </button>
            )}
            {step === 3 && (
              <button
                class="btn btn-primary"
                data-ui={st.gmailOpened ? 'wiz-next' : 'wiz-next-disabled'}
                disabled={!st.gmailOpened}
                onClick={() => onOpenOverlay('sent')}
              >
                Terminar
              </button>
            )}
          </div>
        </>
      )}

      {overlay === 'missing' && (
        <div class="scrim" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && onCloseOverlay()}>
          <div class="sheet" data-ui="sheet">
            <p class="d-title" data-ui="sheet-title">
              F sin foto en la app
            </p>
            <p class="d-text" data-ui="sheet-text">
              El Excel mantiene la F. Si querés, sacales la foto desde la lista.
            </p>
            <div class="missing-list" data-ui="missing-list">
              {missing.map((p, i) => (
                <div key={p.row} class="missing-item" data-ui={i === 0 ? 'missing-item' : undefined}>
                  {p.name}
                </div>
              ))}
            </div>
            <button class="btn btn-wide" data-ui="sheet-close" onClick={onCloseOverlay}>
              Entendido
            </button>
          </div>
        </div>
      )}
      {overlay === 'recipients' && (
        <div class="scrim" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && onCloseOverlay()}>
          <div class="sheet" data-ui="sheet">
            <p class="d-title" data-ui="sheet-title">
              Destinatarios
            </p>
            <p class="d-text" data-ui="sheet-text">
              Una dirección por renglón. Se guardan solo en este teléfono.
            </p>
            <textarea
              class="to-area"
              data-ui="to-input"
              aria-label="Destinatarios"
              value={draft}
              onInput={(e) => setDraft(e.currentTarget.value)}
            />
            <div class="d-actions">
              <button class="btn" data-ui="dialog-cancel" onClick={onCloseOverlay}>
                Cancelar
              </button>
              <button class="btn btn-primary" data-ui="dialog-confirm" onClick={saveDraft}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
      {overlay === 'sent' && !st.done && (
        <div class="scrim scrim-center" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && onCloseOverlay()}>
          <div class="dialog" data-ui="dialog">
            <p class="d-title" data-ui="dialog-title">
              ¿Ya lo enviaste?
            </p>
            <p class="d-text" data-ui="dialog-text">
              Fijate que el mail tenga el Excel adjunto.
            </p>
            <div class="d-actions">
              <a class="btn" data-ui="dialog-cancel" href={mailto} onClick={onCloseOverlay}>
                Volver al mail
              </a>
              <button
                class="btn btn-primary"
                data-ui="dialog-confirm"
                onClick={() => {
                  update({ done: true });
                  onCloseOverlay();
                }}
              >
                Sí, terminé
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
