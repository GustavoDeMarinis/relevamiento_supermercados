import { memo } from 'preact/compat';
import type { Product } from '../excel/reader';
import type { Entry } from '../survey/store';
import { normalizePrice } from '../survey/price';
import { Icon } from './icons';

export interface RowActions {
  onPrice(row: number, price: string): void;
  onOffer(row: number): void;
  onCamera(row: number): void;
  onView(row: number): void;
  onMissing(row: number): void;
}

interface Props extends RowActions {
  product: Product;
  entry: Entry;
}

function RowView({ product, entry, onPrice, onOffer, onCamera, onView, onMissing }: Props) {
  const { row } = product;
  const input = (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    const value = normalizePrice(el.value);
    if (el.value !== value) el.value = value;
    onPrice(row, value);
  };
  return (
    <div class="row" data-ui="row" data-row={row}>
      <div>
        <div class="row-name" data-ui="row-name">
          {product.name}
        </div>
        <div class="row-ean" data-ui="row-ean">
          {product.ean}
        </div>
      </div>
      <div class="row-ctrl">
        <label class="price" data-ui="price">
          <span class="price-sign">$</span>
          <input
            class="price-input"
            data-ui="price-input"
            inputMode="decimal"
            placeholder="Precio"
            value={entry.price}
            onInput={input}
            aria-label="Precio"
          />
        </label>
        <button
          class={entry.offer ? 'offer offer-on' : 'offer'}
          data-ui={entry.offer ? 'offer-on' : 'offer'}
          aria-pressed={entry.offer}
          aria-label="Oferta"
          onClick={() => onOffer(row)}
        >
          A
        </button>
        {entry.photo === 'local' && (
          <button class="photo-done" data-ui="photo-done" aria-label="Ver foto" onClick={() => onView(row)}>
            <Icon name="cam" />
          </button>
        )}
        {entry.photo === 'none' && (
          <button class="photo-btn" data-ui="photo-btn" aria-label="Sacar foto" onClick={() => onCamera(row)}>
            <Icon name="cam" />
          </button>
        )}
        {entry.photo === 'missing' && (
          <button class="photo-missing" data-ui="photo-missing" aria-label="F sin foto en la app" onClick={() => onMissing(row)}>
            F
          </button>
        )}
      </div>
    </div>
  );
}

export const Row = memo(RowView);
