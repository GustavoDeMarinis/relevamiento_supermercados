import { render } from 'preact';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/600.css';
import './ui/tokens.css';
import './app/app.css';
import { App } from './app/App';

render(<App />, document.getElementById('app')!);
