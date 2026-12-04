import { useEffect, useRef, useState } from 'react';
import { Game, INITIAL_GAME_STATUS, type GameStatus } from './game/Game';
import { PlayerHUD } from './PlayerHUD';

const controls = [
  ['WASD', 'move'], ['Mouse', 'look'], ['Space', 'jump'], ['Shift', 'sprint'], ['F', 'light'], ['E', 'pick up'], ['1 / 2', 'consume'], ['Esc', 'release mouse'],
];

function CourtyardPlan() {
  return <svg className="courtyard-plan" viewBox="0 0 180 150" fill="none" aria-hidden="true">
    <path d="M24 16h132v18H24zM24 116h132v18H24zM15 39h18v72H15zM147 39h18v72h-18z" fill="currentColor" opacity=".28" />
    <path d="M48 48h84v54H48zM90 48v54M48 76h84" stroke="currentColor" strokeWidth=".75" opacity=".5" />
    <path d="M51 111h77M40 43v64M140 43v64M51 39h77" stroke="currentColor" strokeDasharray="2 4" opacity=".25" />
    <circle cx="100" cy="110" r="3" fill="currentColor" />
    <path d="m100 101-4 5h8zM173 21V8m-3 4 3-4 3 4" stroke="currentColor" strokeWidth=".8" />
    <text x="170" y="32" fill="currentColor" fontSize="6" fontFamily="monospace">N</text>
  </svg>;
}

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [visited, setVisited] = useState(false);
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState('');
  const [fatal, setFatal] = useState(false);
  const [status, setStatus] = useState<GameStatus>(INITIAL_GAME_STATUS);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    let instance: Game | undefined;
    const lockChange = () => {
      const active = document.pointerLockElement === instance?.canvas;
      setLocked(active); setEntering(false);
      if (active) { setVisited(true); setError(''); }
      else button.current?.focus();
    };
    const lockError = () => {
      setEntering(false);
      setError('Mouse capture was blocked. Click Enter courtyard again, or open this preview in a new tab.');
    };
    const contextLost = (event: Event) => {
      event.preventDefault(); document.exitPointerLock(); setFatal(true);
      setError('The graphics context was lost. Reload the page to return to the courtyard.');
    };
    try {
      instance = new Game(host.current!); game.current = instance;
      instance.onStatus = setStatus;
      instance.ready.then(() => { if (alive) setReady(true); }).catch(() => {
        if (alive) { setFatal(true); setError('A character or item image could not load. Reload the page to try again.'); }
      });
      instance.canvas.addEventListener('webglcontextlost', contextLost);
    } catch (cause) {
      console.error(cause); setFatal(true);
      setError('This courtyard needs WebGL. Try a current desktop browser with hardware acceleration enabled.');
    }
    document.addEventListener('pointerlockchange', lockChange);
    document.addEventListener('pointerlockerror', lockError);
    return () => {
      alive = false;
      document.removeEventListener('pointerlockchange', lockChange);
      document.removeEventListener('pointerlockerror', lockError);
      instance?.canvas.removeEventListener('webglcontextlost', contextLost);
      instance?.dispose(); game.current = null;
    };
  }, []);

  async function enter() {
    setError(''); setEntering(true);
    try { await game.current?.enter(); }
    catch (cause) {
      setEntering(false);
      setError(cause instanceof Error ? `${cause.message} Try entering again; if blocked, open the preview in a new tab.` : 'Mouse capture failed. Please try again.');
    }
  }

  return <main className={`app ${locked ? 'is-playing' : ''} ${status.sprinting ? 'is-sprinting' : ''}`}>
    <div className="game-viewport" ref={host} />
    <div className="film-grain" aria-hidden="true" />
    <div className="edge-shade" aria-hidden="true" />
    <header className="masthead">
      <div className="identity">
        <svg className="identity-mark" viewBox="0 0 30 34" fill="none" aria-hidden="true"><path d="M1 33V1h8v32m6 0V9h6v24m6 0V1h2v32M0 33h30" stroke="currentColor" /><path d="M4 5h2m-2 5h2m-2 5h2m-2 5h2m-2 5h2m11-12h1m-1 5h1m-1 5h1m-1 5h1" stroke="currentColor" /></svg>
        <div><div className="wordmark" lang="ru">МУРИНО</div><div className="eyebrow brand-caption">COURTYARD STUDY / 01</div></div>
      </div>
      <div className="conditions"><div className="eyebrow"><span className="status-dot" />MAP PROTOTYPE</div><div className="weather">Leningrad Oblast <span> / </span> Low visibility</div>{locked && <div className="audio-readout eyebrow">M · {status.audio.muted ? 'MUTED' : status.audio.status === 'ready' ? 'AUDIO ON' : status.audio.status === 'loading' ? 'AUDIO LOADING' : 'AUDIO LIMITED'}</div>}</div>
    </header>

    {!locked && <section className="entry-panel" aria-label={visited ? 'Paused' : 'Enter the prototype'}>
      <div className="intro">
        <div className="section-label eyebrow"><span className="short-rule" />{visited ? 'PAUSED / MOUSE RELEASED' : 'A FIRST-PERSON PLACE STUDY'}</div>
        <h1>{visited ? <>The courtyard<br />is still here.</> : <>Between<br />the blocks<span className="title-period">.</span></>}</h1>
        <p className="intro-copy">Concrete above. Asphalt below. A little light through the fog.<br className="desktop-break" /> A small corner of Murino, slowly disappearing into grey.</p>
        <div className="entry-actions">
          <button ref={button} onClick={enter} disabled={!ready || entering || fatal} className="enter-button">
            <span>{fatal ? 'Unable to enter' : !ready ? 'Preparing courtyard…' : entering ? 'Capturing mouse…' : visited ? 'Resume walk' : 'Enter courtyard'}</span><span className="button-arrow" aria-hidden="true">↗</span>
          </button>
          <span className="desktop-note">DESKTOP<br />KEYBOARD + MOUSE</span>
        </div>
        {error && <p className="error-message" role="alert">{error}</p>}
      </div>
      <aside className="map-note"><CourtyardPlan /><div className="eyebrow">COURTYARD 01</div><p>Residential block<br />Murino, Russia</p><div className="map-note-footer">STATIC WORLD <span> / </span> FREE WALK</div>
        <details className="audio-settings"><summary>Audio settings <span>+</span></summary>
          <label>Music <span>{Math.round(status.audio.musicVolume * 100)}%</span><input type="range" min="0" max="1" step="0.01" value={status.audio.musicVolume} onChange={event => game.current?.setAudioSettings({ musicVolume: Number(event.target.value) })} /></label>
          <label>Effects <span>{Math.round(status.audio.effectsVolume * 100)}%</span><input type="range" min="0" max="1" step="0.01" value={status.audio.effectsVolume} onChange={event => game.current?.setAudioSettings({ effectsVolume: Number(event.target.value) })} /></label>
          <button className="mute-button" aria-pressed={status.audio.muted} onClick={() => game.current?.setAudioSettings({ muted: !status.audio.muted })}>{status.audio.muted ? 'Unmute' : 'Mute all'} <kbd>M</kbd></button>
          <p className="audio-help">Original Murino OST + voice.<br />Audio starts after entering.</p>
          {['unavailable', 'partial', 'blocked'].includes(status.audio.status) && <p className="audio-warning">{status.audio.status === 'blocked' ? 'Audio was blocked. Resume the walk to retry.' : 'Some audio could not load. Reload to retry.'}</p>}
        </details></aside>
    </section>}

    {locked && <><PlayerHUD status={status} /><div className="reticle" aria-hidden="true" /><div className="walk-status eyebrow"><span className="walk-indicator" />{status.sprinting ? 'SPRINTING' : 'EXPLORING'}<span className="distance">{String(Math.floor(status.distance)).padStart(3, '0')} M WALKED</span></div></>}
    <footer className="controls-bar">
      <div className="controls-label eyebrow">{locked ? 'IN THE COURTYARD' : 'TAKE YOUR TIME'}</div>
      <div className="controls" aria-label="Game controls">{controls.map(([key, action]) => <span className="control" key={key}><kbd>{key}</kbd><span>{action}</span></span>)}</div>
      <div className="build-label eyebrow">BUILD 0.2 <span> / </span> MURINO</div>
    </footer>
    <div className="mobile-warning">Designed for a desktop keyboard and mouse.</div>
  </main>;
}
