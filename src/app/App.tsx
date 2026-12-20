import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { readSurvey, type ParsedSurvey } from '../excel/reader';
import { foldedGroups } from '../survey/folding';
import { groupByCategory, isUngrouped } from '../survey/groups';
import { photoFileNames } from '../survey/photoName';
import { matches } from '../survey/search';
import { downscale } from '../survey/photo';
import {
  EMPTY_ENTRY,
  closeBanner,
  createSurvey,
  deletePhoto,
  loadSurvey,
  photoCount,
  saveCompleted,
  savePhoto,
  saveEntry,
  type Entries,
  type Entry,
  type LoadedSurvey,
} from '../survey/store';
import { Icon } from './icons';
import { Row } from './Row';
import { Submit } from './Submit';
import { StartScreen } from './StartScreen';
import { Viewer } from './Viewer';

const XLSX_ACCEPT = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

type Layer =
  | { kind: 'menu' }
  | { kind: 'cats' }
  | { kind: 'search' }
  | { kind: 'replace'; file: { name: string; bytes: ArrayBuffer }; parsed: ParsedSurvey; photos: number }
  | { kind: 'viewer'; row: number }
  | { kind: 'confirm-delete'; row: number }
  | { kind: 'f-missing'; row: number }
  | { kind: 'submit' }
  | { kind: 'submit-missing' }
  | { kind: 'submit-sent' }
  | { kind: 'submit-recipients' };

const productsText = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`;
const NO_CATEGORY = 'Sin categoría';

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
  const [query, setQuery] = useState('');
  const [completed, setCompleted] = useState<string[]>([]);

  const layersRef = useRef<Layer[]>([]);
  const entriesRef = useRef<Entries>({});
  const loadedRef = useRef<LoadedSurvey | null | undefined>(undefined);
  const pendingRow = useRef<number | null>(null);
  const excelInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  // The row at the top of the list when search opened, and how far from the top edge it sat.
  const savedScroll = useRef<{ row: string; offset: number } | null>(null);
  const wasSearching = useRef(false);
  // Indexes of the groups touching the top edge of the list; the lowest one is the pinned category.
  const topGroups = useRef(new Set<number>());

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
    setCompleted(survey?.completed ?? []);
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
  // Swaps the top layer for another one, without adding a history entry.
  const replaceTop = (layer: Layer) => {
    const next = [...layersRef.current.slice(0, -1), layer];
    history.replaceState({ depth: next.length }, '');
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

  const toggleCompleted = (category: string) => {
    const next = completed.includes(category) ? completed.filter((c) => c !== category) : [...completed, category];
    setCompleted(next);
    void saveCompleted(next);
  };

  const confirmReplace = async (layer: Extract<Layer, { kind: 'replace' }>) => {
    const fresh = await createSurvey(layer.file, layer.parsed);
    apply(fresh);
    closeAll();
  };

  const names = useMemo(() => photoFileNames(loaded?.survey.products ?? []), [loaded]);
  const searching = layers.some((l) => l.kind === 'search');
  const allGroups = useMemo(() => groupByCategory(loaded?.survey.products ?? []), [loaded]);
  const ungrouped = isUngrouped(allGroups);
  const trimmed = query.trim();
  const found = useMemo(() => {
    const products = loaded?.survey.products ?? [];
    return searching && trimmed !== '' ? products.filter((p) => matches(p, trimmed)) : products;
  }, [loaded, searching, trimmed]);
  const groups = useMemo(() => (found === loaded?.survey.products ? allGroups : groupByCategory(found)), [found, allGroups, loaded]);
  const showHeaders = !isUngrouped(groups);
  const completedSet = useMemo(() => new Set(completed), [completed]);
  const folded = foldedGroups(groups, completedSet, searching);
  const showSheet = layers.some((l) => l.kind === 'cats');

  // Which category is pinned: observe a thin strip at the top of the list (no scroll listeners).
  useEffect(() => {
    const list = listRef.current;
    topGroups.current = new Set();
    if (!list || !showHeaders) return;
    const els = [...list.querySelectorAll<HTMLElement>('[data-group]')];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = Number((e.target as HTMLElement).dataset.group);
          if (e.isIntersecting) topGroups.current.add(i);
          else topGroups.current.delete(i);
        }
      },
      { root: list, rootMargin: '0px 0px -98% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [groups, showHeaders, loaded]);

  // Search open: remember the scroll and focus the field. Search closed: clear it and go back to where she was.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (searching && !wasSearching.current) {
      savedScroll.current = null;
      if (list) {
        const top = list.getBoundingClientRect().top;
        for (const el of list.querySelectorAll<HTMLElement>('[data-row]')) {
          const r = el.getBoundingClientRect();
          if (r.bottom > top) {
            savedScroll.current = { row: el.dataset.row ?? '', offset: r.top - top };
            break;
          }
        }
      }
      searchInput.current?.focus();
    }
    if (!searching && wasSearching.current) {
      setQuery('');
      const saved = savedScroll.current;
      const restore = () => {
        const el = saved && list?.querySelector<HTMLElement>(`[data-row="${saved.row}"]`);
        if (list && el && saved) list.scrollTop += el.getBoundingClientRect().top - list.getBoundingClientRect().top - saved.offset;
      };
      // Rows skipped by content-visibility change size once drawn: correct again after the first paint.
      restore();
      requestAnimationFrame(() => {
        restore();
        requestAnimationFrame(restore);
      });
    }
    wasSearching.current = searching;
  }, [searching]);
  const top = layers[layers.length - 1];
  const viewerLayer = layers.find((l): l is Extract<Layer, { kind: 'viewer' }> => l.kind === 'viewer');
  const currentGroup = topGroups.current.size > 0 ? Math.min(...topGroups.current) : 0;
  const goToCategory = (i: number) => {
    const list = listRef.current;
    const el = list?.querySelectorAll<HTMLElement>('[data-group]')[i];
    if (list && el) list.scrollTop += el.getBoundingClientRect().top - list.getBoundingClientRect().top;
    close();
  };
  const closeSubmit = () => {
    const at = layersRef.current.findIndex((l) => l.kind === 'submit');
    if (at >= 0) history.go(at - layersRef.current.length);
  };
  // Stable identity: the wizard listens to visibility changes with it.
  const OVERLAYS = ['submit-missing', 'submit-sent', 'submit-recipients'];
  const openSubmitOverlay = useCallback((kind: 'missing' | 'sent' | 'recipients') => {
    if (layersRef.current.some((l) => OVERLAYS.includes(l.kind))) return;
    open({ kind: kind === 'missing' ? 'submit-missing' : kind === 'sent' ? 'submit-sent' : 'submit-recipients' });
  }, []);
  const closeOverlay = () => {
    const t = layersRef.current[layersRef.current.length - 1];
    if (t && OVERLAYS.includes(t.kind)) close();
  };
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
      <div class="screen" data-ui-screen={searching ? 'search' : 'list'}>
        {searching ? (
          <div class="search-bar" data-ui="search-bar">
            <button class="icon-btn" data-ui="search-back" aria-label="Volver" onClick={close}>
              <Icon name="back" />
            </button>
            <label class="search-field" data-ui="search-field">
              <Icon name="search" size={20} />
              <input
                ref={searchInput}
                class="search-input"
                data-ui="search-input"
                placeholder="Nombre, código o EAN"
                aria-label="Buscar"
                value={query}
                onInput={(e) => setQuery(e.currentTarget.value)}
              />
            </label>
            {query !== '' && (
              <button
                class="icon-btn"
                data-ui="search-clear"
                aria-label="Borrar búsqueda"
                onClick={() => {
                  setQuery('');
                  searchInput.current?.focus();
                }}
              >
                <Icon name="close" />
              </button>
            )}
          </div>
        ) : (
          <div class="header" data-ui="header">
            <div class="h-text">
              <span class="h-title" data-ui="header-title">
                {survey.baseName}
              </span>
              <span class="h-sub" data-ui="header-sub">
                Se guarda solo
              </span>
            </div>
            <div class="h-actions">
              <button class="icon-btn" data-ui="search-btn" aria-label="Buscar" onClick={() => open({ kind: 'search' })}>
                <Icon name="search" />
              </button>
              <button
                class="icon-btn"
                data-ui={ungrouped ? 'cats-btn-disabled' : 'cats-btn'}
                aria-label={ungrouped ? 'Ir a categoría (sin categorías)' : 'Ir a categoría'}
                disabled={ungrouped}
                onClick={() => open({ kind: 'cats' })}
              >
                <Icon name="cats" />
              </button>
              <button class="icon-btn" data-ui="menu" aria-label="Menú" onClick={() => open({ kind: 'menu' })}>
                <Icon name="more" />
              </button>
            </div>
          </div>
        )}
        {searching && trimmed !== '' && found.length > 0 && (
          <div class="search-count" data-ui="search-count">
            {productsText(found.length)}
          </div>
        )}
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
                ? 'No se pudo leer el Excel. No encontré la columna “YAGUAR - TIGRE” en ninguna hoja. ¿Es el archivo correcto? Tu relevamiento sigue como estaba.'
                : 'No se pudo guardar la foto. Probá de nuevo.'}
            </p>
            <button class="icon-btn" data-ui="banner-close" aria-label="Cerrar" onClick={() => setListError(null)}>
              ✕
            </button>
          </div>
        )}
        <div class="list" data-ui="list" ref={listRef}>
          {searching && found.length === 0 ? (
            <div class="empty" data-ui="search-empty">
              <p class="empty-title" data-ui="empty-title">
                No encontré “{trimmed}”
              </p>
              <p class="empty-text" data-ui="empty-text">
                Probá con otra palabra, el código o el EAN.
              </p>
            </div>
          ) : (
            groups.map((g, i) => {
              const done = folded[i] === true;
              const label = g.category || NO_CATEGORY;
              return (
                <div key={`${i}:${g.category}`} data-group={i}>
                  {showHeaders && (
                    <div
                      class={searching ? 'cat-header cat-search' : done ? 'cat-header cat-header-done' : 'cat-header'}
                      data-ui={searching ? 'cat-header-search' : done ? 'cat-header-done' : 'cat-header'}
                    >
                      <div class="cat-text">
                        <span class="cat-name" data-ui={done ? 'cat-name-done' : 'cat-name'}>
                          {label}
                        </span>
                        <span class="cat-count" data-ui={done ? 'cat-count-done' : 'cat-count'}>
                          {done ? 'Completa' : productsText(g.products.length)}
                        </span>
                      </div>
                      {!searching && (
                        <button
                          class={done ? 'cat-check cat-check-on' : 'cat-check'}
                          data-ui={done ? 'cat-check-on' : 'cat-check'}
                          aria-pressed={done}
                          aria-label={done ? `Desmarcar ${label.toLowerCase()}` : `Marcar ${label.toLowerCase()} como completa`}
                          onClick={() => toggleCompleted(g.category)}
                        >
                          <Icon name={done ? 'checkCircle' : 'circle'} size={28} />
                        </button>
                      )}
                    </div>
                  )}
                  {!done && g.products.map((p) => <Row key={p.row} product={p} entry={entries[p.row] ?? EMPTY_ENTRY} {...actions} />)}
                </div>
              );
            })
          )}
        </div>

        {showSheet && (
          <div class="scrim" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
            <div class="sheet-full" data-ui="cats-sheet">
              <div class="sheet-head" data-ui="cats-head">
                <p class="sheet-title" data-ui="cats-title">
                  Ir a categoría
                </p>
                <button class="icon-btn" data-ui="cats-close" aria-label="Cerrar" onClick={close}>
                  <Icon name="close" />
                </button>
              </div>
              <div class="cat-list" data-ui="cat-list">
                {allGroups.map((g, i) => {
                  const current = i === currentGroup;
                  const done = completedSet.has(g.category);
                  return (
                    <button
                      key={i}
                      class={`cat-item${current ? ' cat-item-current' : ''}${done ? ' cat-item-done' : ''}`}
                      data-ui={done ? 'cat-item-done' : current ? 'cat-item-current' : 'cat-item'}
                      onClick={() => goToCategory(i)}
                    >
                      <span class="cat-item-main">
                        {done && <Icon name="tick" size={20} cls="cat-item-tick" ui="cat-item-tick" />}
                        <span data-ui={done ? 'cat-item-done-name' : current ? undefined : 'cat-item-name'}>{g.category || NO_CATEGORY}</span>
                      </span>
                      <span class="cat-item-count" data-ui={current || done ? undefined : 'cat-item-count'}>
                        {g.products.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {top?.kind === 'menu' && (
          <div class="scrim" data-ui="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
            <div class="sheet" data-ui="sheet">
              <button class="sheet-item" data-ui="sheet-item" onClick={() => replaceTop({ kind: 'submit' })}>
                <Icon name="send" />
                Enviar relevamiento
              </button>
              <button
                class="sheet-item"
                data-ui="sheet-item-2"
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
      {layers.some((l) => l.kind === 'submit') && (
        <Submit
          survey={survey}
          entries={entries}
          names={names}
          overlay={top?.kind === 'submit-missing' ? 'missing' : top?.kind === 'submit-sent' ? 'sent' : top?.kind === 'submit-recipients' ? 'recipients' : null}
          onClose={closeSubmit}
          onOpenOverlay={openSubmitOverlay}
          onCloseOverlay={closeOverlay}
        />
      )}
      {inputs}
    </div>
  );
}
