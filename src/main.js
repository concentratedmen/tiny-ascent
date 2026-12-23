import './styles/tokens.css';
import './styles/main.css';
import { SoundEngine } from './core/audio.js';
import { loadSaveState } from './core/state.js';
import { TinyAscentEngine } from './game/engine.js';
import { setupHUD } from './ui/hud.js';

// Feature-detect native <input type="checkbox" switch> fallback lightly (no external polyfill bloat required)
const save = loadSaveState();
const sound = new SoundEngine();
const canvas = document.getElementById('game-canvas');

let hud = null;
const engine = new TinyAscentEngine(canvas, save, sound, (event, payload) => {
  hud?.handleUIEvent(event, payload);
});
hud = setupHUD(save, engine, sound);

// Clean teardown for Vite HMR
if (import.meta.hot) {
  import.meta.hot.dispose(() => engine.dispose());
}
