import { Icon } from './icons';

interface Props {
  reading: boolean;
  error: boolean;
  onPick(): void;
}

export function StartScreen({ reading, error, onPick }: Props) {
  if (reading) {
    return (
      <div class="screen start" data-ui-screen="start:loading">
        <div class="loading" data-ui="loading">
          <span class="spin" data-ui="spinner"></span>Leyendo el Excel…
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div class="screen start" data-ui-screen="start:error">
        <div class="error" data-ui="load-error">
          <b>No se pudo leer el Excel.</b> No encontré la hoja “Consolidado” con la columna “YAGUAR - TIGRE”. ¿Es el archivo correcto?
        </div>
        <button class="btn btn-primary btn-wide" data-ui="load" onClick={onPick}>
          Elegir otro archivo
        </button>
      </div>
    );
  }
  return (
    <div class="screen start" data-ui-screen="start">
      <h2 class="start-title" data-ui="start-title">
        Relevamiento de precios
      </h2>
      <p class="start-text" data-ui="start-text">
        Cargá el Excel que te llegó por mail para empezar.
      </p>
      <button class="btn btn-primary btn-wide" data-ui="load" onClick={onPick}>
        <Icon name="file" size={22} />
        Cargar Excel
      </button>
      <p class="note" data-ui="start-note">
        Todo se guarda en el teléfono, aunque no haya señal.
      </p>
    </div>
  );
}
