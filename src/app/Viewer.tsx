import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadPhoto } from '../survey/store';
import { Icon } from './icons';

interface Props {
  row: number;
  name: string;
  fileName: string;
  /** Changes when the photo is replaced, to reload it. */
  version: number;
  onBack(): void;
  onRetake(): void;
  onDelete(): void;
  /** Overlays drawn over the viewer (confirmation dialog). */
  children?: ComponentChildren;
}

export function Viewer({ row, name, fileName, version, onBack, onRetake, onDelete, children }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let made: string | null = null;
    let cancelled = false;
    void loadPhoto(row).then((blob) => {
      if (cancelled || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [row, version]);

  return (
    <div class="screen viewer" data-ui-screen="photo">
      <div class="header" data-ui="header">
        <button class="icon-btn" data-ui="back" aria-label="Volver" onClick={onBack}>
          <Icon name="back" />
        </button>
        <div class="h-text">
          <span class="h-title">Foto</span>
        </div>
      </div>
      <div class="v-img" data-ui="photo-view">
        {url && <img src={url} alt={name} />}
      </div>
      <div class="v-foot">
        <p class="v-name" data-ui="photo-name">
          {name}
        </p>
        <p class="v-file" data-ui="photo-file">
          {fileName}
        </p>
        <div class="v-actions">
          <button class="btn" data-ui="retake" onClick={onRetake}>
            <Icon name="cam" size={22} />
            Volver a sacar
          </button>
          <button class="btn" data-ui="delete" onClick={onDelete}>
            Borrar foto
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}
