import { render } from 'preact';
import { useState } from 'preact/hooks';

interface Photo {
  file: File;
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function errText(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}

function App() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [excel, setExcel] = useState<File | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const say = (m: string) => setLog((l) => [m, ...l]);

  const addPhoto = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    const name = `PRUEBA ${photos.length + 1} ALIM CARN-POLL X3K.jpg`;
    setPhotos((p) => [...p, { file: new File([f], name, { type: f.type || 'image/jpeg' }) }]);
    input.value = '';
  };

  const sharePhotos = async () => {
    const files = photos.map((p) => p.file);
    try {
      if (!navigator.canShare?.({ files })) return say('Fotos: tipo de archivo no permitido (canShare = false)');
      await navigator.share({ files });
      say('Fotos: OK');
    } catch (e) {
      say(`Fotos: ${errText(e)}`);
    }
  };

  const shareExcel = async () => {
    if (!excel) return say('Elegí un Excel primero');
    const type = excel.type || XLSX_MIME;
    const file = new File([excel], excel.name, { type });
    const base = excel.name.replace(/\.xlsx$/i, '');
    const data = {
      files: [file],
      title: `${base} - Finalizado`,
      text: 'Hola, adjunto el relevamiento.\n\nFotos: https://example.com',
    };
    try {
      if (!navigator.canShare?.(data)) return say(`Excel: tipo de archivo no permitido (${type})`);
      await navigator.share(data);
      say(`Excel: OK (${type})`);
    } catch (e) {
      say(`Excel: ${errText(e)}`);
    }
  };

  const downloadExcel = () => {
    if (!excel) return say('Elegí un Excel primero');
    const name = `${excel.name.replace(/\.xlsx$/i, '')} - Finalizado.xlsx`;
    const url = URL.createObjectURL(excel);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    say(`Descargado: ${name}`);
  };

  const openGmail = () => {
    if (!excel) return say('Elegí un Excel primero');
    const base = excel.name.replace(/\.xlsx$/i, '');
    const subject = `${base} - Finalizado`;
    const body = `Hola, adjunto el relevamiento.\n\nFotos: ${link || 'https://example.com'}`;
    say(`Abriendo Gmail con el link: ${link || 'https://example.com'}`);
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setLink(text);
      say(`Link pegado: ${text}`);
    } catch (e) {
      say(`Pegar: ${errText(e)}`);
    }
  };

  return (
    <div>
      <h1>Prueba de compartir</h1>
      <p>{navigator.userAgent}</p>
      <p>
        navigator.share: {typeof navigator.share === 'function' ? 'sí' : 'no'} · navigator.canShare:{' '}
        {typeof navigator.canShare === 'function' ? 'sí' : 'no'}
      </p>

      <h2>Fotos</h2>
      <label>
        Sacar foto de prueba
        <input type="file" accept="image/*" capture="environment" onChange={addPhoto} />
      </label>
      <ul>
        {photos.map((p) => (
          <li key={p.file.name}>{p.file.name}</li>
        ))}
      </ul>
      <button onClick={sharePhotos}>Compartir fotos</button>

      <h2>Excel</h2>
      <label>
        Elegir Excel
        <input type="file" accept=".xlsx" onChange={(e) => setExcel((e.target as HTMLInputElement).files?.[0] ?? null)} />
      </label>
      <p>{excel ? `${excel.name} (${excel.type || 'sin tipo'})` : 'Ningún Excel elegido'}</p>
      <button onClick={shareExcel}>Compartir Excel por mail</button>
      <button onClick={downloadExcel}>Descargar Excel</button>
      <button onClick={openGmail}>Abrir Gmail</button>

      <h2>Link</h2>
      <button onClick={paste}>Pegar link</button>

      <h2>Resultados</h2>
      <ul>
        {log.map((m, i) => (
          <li key={i}>{m}</li>
        ))}
      </ul>
    </div>
  );
}

render(<App />, document.getElementById('app')!);
