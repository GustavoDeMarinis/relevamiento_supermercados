import { render } from 'preact';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/600.css';
import './ui/tokens.css';
import './app/app.css';
import { App } from './app/App';

render(<App />, document.getElementById('app')!);

// Production only. The new worker waits and takes over once every window is closed.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}
