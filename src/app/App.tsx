import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { readSurvey, type ParsedSurvey } from '../excel/reader';
import { photoFileNames } from '../survey/photoName';
import { downscale } from '../survey/photo';
import {
  EMPTY_ENTRY,
  closeBanner,
  createSurvey,
  deletePhoto,
  loadSurvey,
  photoCount,
  savePhoto,
  saveEntry,
  type Entries,
  type Entry,
  type LoadedSurvey,
} from '../survey/store';
import { Icon } from './icons';
import { Row } from './Row';
import { StartScreen } from './StartScreen';
import { Viewer } from './Viewer';

const XLSX_ACCEPT = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

type Layer =
  | { kind: 'menu' }
  | { kind: 'replace'; file: { name: string; bytes: ArrayBuffer }; parsed: ParsedSurvey; photos: number }
  | { kind: 'viewer'; row: number }
  | { kind: 'confirm-delete'; row: number }
  | { kind: 'f-missing'; row: number };

const photosText = (n: number) => (n === 0 ? '' : n === 1 ? ' y su foto' : ` y sus ${n} fotos`);

export function App() {
  // undefined while the stored survey is being read.
  const [loaded, setLoaded] = useState<LoadedSurvey | null | undefined>(undefined);
  const [entries, setEntries] = useState<Entries>({});
  const [bannerClosed, setBannerClosed] = useState(false);
  const [reading, setReading] = useState(false);
  const [startError, setStartError] = useState(false);
  const [listError, setListError] = useState<'file' | 'photo' | null>(null);
  const [layers, setLayersState] = useState<Layer[]>([]);
  const [photoVersion, setPhotoVersion] = useState(0);

  const layersRef = useRef<Layer[]>([]);
  const entriesRef = useRef<Entries>({});
  const loadedRef = useRef<LoadedSurvey | null | undefined>(undefined);
  const pendingRow = useRef<number | null>(null);
  const excelInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  const setLayers = (next: Layer[]) => {
    layersRef.current = next;
    setLayersState(next);
  };
  const apply = (survey: LoadedSurvey | null) => {
    loadedRef.current = survey;
    entriesRef.current = survey?.entries ?? {};
    setLoaded(survey);
    setEntries(entriesRef.current);
    setBannerClosed(survey?.bannerClosed ?? false);
  };

  // Boot: open the stored survey, if any.
  useEffect(() => {
    history.replaceState({ depth: 0 }, '');
    void loadSurvey().then(apply);
    const onPop = (e: PopStateEvent) => {
      const depth = (e.state as { depth?: number } | null)?.depth ?? 0;
      if (depth < layersRef.current.length) setLayers(layersRef.current.slice(0, depth));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const open = (layer: Layer) => {
    const next = [...layersRef.current, layer];
    history.pushState({ depth: next.length }, '');
    setLayers(next);
  };
  const close = () => {
    if (layersRef.current.length > 0) history.back();
  };
  const closeAll = () => {
    if (layersRef.current.length > 0) history.go(-layersRef.current.length);
  };

  const updateEntry = useCallback((row: number, patch: Partial<Entry>) => {
    const next: Entry = { ...(entriesRef.current[row] ?? EMPTY_ENTRY), ...patch };
    entriesRef.current = { ...entriesRef.current, [row]: next };
    setEntries(entriesRef.current);
    void saveEntry(row, next);
  }, []);

  const actions = useMemo(
    () => ({
      onPrice: (row: number, price: string) => updateEntry(row, { price }),
      onOffer: (row: number) => updateEntry(row, { offer: !(entriesRef.current[row] ?? EMPTY_ENTRY).offer }),
      onCamera: (row: number) => {
        pendingRow.current = row;
        photoInput.current?.click();
      },
      onView: (row: number) => open({ kind: 'viewer', row }),
      onMissing: (row: number) => open({ kind: 'f-missing', row }),
    }),
    [updateEntry],
  );

  const onExcelChosen = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const replacing = loadedRef.current != null;
    if (!replacing) {
      setReading(true);
      setStartError(false);
    }
    setListError(null);
    try {
      const bytes = await file.arrayBuffer();
      const parsed = await readSurvey(bytes);
      const f = { name: file.name, bytes };
      if (replacing) {
        open({ kind: 'replace', file: f, parsed, photos: await photoCount() });
      } else {
        apply(await createSurvey(f, parsed));
      }
    } catch {
      if (replacing) setListError('file');
      else setStartError(true);
    } finally {
      setReading(false);
    }
  };

  const onPhotoChosen = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const row = pendingRow.current;
    if (!file || row === null) return;
    setListError(null);
    try {
      const blob = await downscale(file);
      await savePhoto(row, blob);
      updateEntry(row, { photo: 'local' });
      setPhotoVersion((v) => v + 1);
    } catch {
      // The product keeps its previous state; a failed retake keeps the old photo.
      setListError('photo');
    }
  };

  const confirmReplace = async (layer: Extract<Layer, { kind: 'replace' }>) => {
    const fresh = await createSurvey(layer.file, layer.parsed);
    apply(fresh);
    closeAll();
  };

  const names = useMemo(() => photoFileNames(loaded?.survey.products ?? []), [loaded]);
  const top = layers[layers.length - 1];
  const viewerLayer = layers.find((l): l is Extract<Layer, { kind: 'viewer' }> => l.kind === 'viewer');
  const pickExcel = () => excelInput.current?.click();

  const inputs = (
    <>
      <input ref={excelInput} type="file" hidden accept={XLSX_ACCEPT} onChange={onExcelChosen} />
      <input ref={photoInput} type="file" hidden accept="image/*" capture="environment" onChange={onPhotoChosen} />
    </>
  );

  if (loaded === undefined) return <div class="app" />;
  if (loaded === null) {
    return (
      <div class="app">
        <StartScreen reading={reading} error={startError} onPick={pickExcel} />
        {inputs}
      </div>
    );
  }

  const { survey } = loaded;
  const product = (row: number) => survey.products.find((p) => p.row === row);
  const viewerProduct = viewerLayer ? product(viewerLayer.row) : undefined;

  return (
    <div class="app">
      <div class="screen" data-ui-screen="list">
        <div class="header" data-ui="header">
          <div class="h-text">
            <span class="h-title" data-ui="header-title">
              {survey.baseName}
            </span>
            <span class="h-sub" data-ui="header-sub">
              Se guarda solo
            </span>
          </div>
          <button class="icon-btn" data-ui="menu" aria-label="Menú" onClick={() => open({ kind: 'menu' })}>
            <Icon name="more" />
          </button>
        </div>
        {survey.restoredCount > 0 && !bannerClosed && (
          <div class="banner" data-ui="banner">
            <Icon name="info" size={22} />
            <p data-ui="banner-text">Cargaste un Finalizado: recuperé precios, ofertas y F. Las fotos de antes no están en la app.</p>
            <button
              class="icon-btn"
              data-ui="banner-close"
              aria-label="Cerrar"
              onClick={() => {
                setBannerClosed(true);
                void closeBanner();
              }}
            >
              ✕
            </button>
          </div>
        )}
        {listError && (
          <div class="banner banner-error" data-ui="banner-error">
            <Icon name="info" size={22} />
            <p data-ui="banner-error-text">
              {listError === 'file'
                ? 'No se pudo leer el Excel. No encontré la hoja “Consolidado” con la columna “YAGUAR - TIGRE”. ¿Es el archivo correcto? Tu relevamiento sigue como estaba.'
                : 'No se pudo guardar la foto. Probá de nuevo.'}
            </p>
            <button class="icon-btn" data-ui="banner-close" aria-label="Cerrar" onClick={() => setListError(null)}>
              ✕
            </button>
          </div>
        )}
        <div class="list" data-ui="list">
          {survey.products.map((p) => (
            <Row key={p.row} product={p} entry={entries[p.row] ?? EMPTY_ENTRY} {...actions} />
          ))}
        </div>

        {top?.kind === 'menu' && (
          <div class="scrim" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
            <div class="sheet" data-ui="sheet">
              <button
                class="sheet-item"
                data-ui="sheet-item"
                onClick={() => {
                  close();
                  pickExcel();
                }}
              >
                <Icon name="file" />
                Cargar otro Excel
              </button>
            </div>
          </div>
        )}
        {top?.kind === 'replace' && (
          <div class="scrim scrim-center" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
            <div class="dialog" data-ui="dialog">
              <p class="d-title" data-ui="dialog-title">
                ¿Cargar otro Excel?
              </p>
              <p class="d-text" data-ui="dialog-text">
                Se borra el relevamiento de “{survey.baseName}”{photosText(top.photos)}. No se puede deshacer.
              </p>
              <div class="d-actions">
                <button class="btn" data-ui="dialog-cancel" onClick={close}>
                  Cancelar
                </button>
                <button class="btn btn-danger" data-ui="dialog-confirm" onClick={() => void confirmReplace(top)}>
                  Borrar y cargar
                </button>
              </div>
            </div>
          </div>
        )}
        {top?.kind === 'f-missing' && (
          <div class="scrim" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
            <div class="sheet" data-ui="sheet">
              <p class="d-text" data-ui="sheet-text">
                Este producto tiene F, pero la foto no está en la app.
              </p>
              <button
                class="sheet-item"
                data-ui="sheet-item"
                onClick={() => {
                  const row = top.row;
                  close();
                  actions.onCamera(row);
                }}
              >
                <Icon name="cam" />
                Sacar foto
              </button>
              <button
                class="sheet-item"
                data-ui="sheet-item-2"
                onClick={() => {
                  updateEntry(top.row, { photo: 'none' });
                  close();
                }}
              >
                Quitar la F
              </button>
            </div>
          </div>
        )}
      </div>

      {viewerLayer && viewerProduct && (
        <Viewer
            row={viewerLayer.row}
            name={viewerProduct.name}
            fileName={names.get(viewerLayer.row) ?? ''}
            version={photoVersion}
            onBack={close}
            onRetake={() => actions.onCamera(viewerLayer.row)}
            onDelete={() => open({ kind: 'confirm-delete', row: viewerLayer.row })}
          >
          {top?.kind === 'confirm-delete' && (
            <div class="scrim scrim-center" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
              <div class="dialog" data-ui="dialog">
                <p class="d-title" data-ui="dialog-title">¿Borrar la foto?</p>
                <p class="d-text" data-ui="dialog-text">Se quita la F de este producto.</p>
                <div class="d-actions">
                  <button class="btn" data-ui="dialog-cancel" onClick={close}>
                    Cancelar
                  </button>
                  <button
                    class="btn btn-danger"
                    data-ui="dialog-confirm"
                    onClick={() => {
                      const row = top.row;
                      updateEntry(row, { photo: 'none' });
                      void deletePhoto(row);
                      closeAll();
                    }}
                  >
                    Borrar
                  </button>
                </div>
              </div>
            </div>
          )}
        </Viewer>
      )}
      {inputs}
    </div>
  );
}
