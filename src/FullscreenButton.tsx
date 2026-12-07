import { useEffect, useState } from 'react';

// Older Safari exposes the document fullscreen API with a WebKit prefix.
type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => void | Promise<void>;
};
type FullscreenRoot = HTMLElement & {
  webkitRequestFullscreen?: () => void | Promise<void>;
};

export function FullscreenButton() {
  const doc = document as FullscreenDocument;
  const root = document.documentElement as FullscreenRoot;
  const isFullscreen = () => Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  const [active, setActive] = useState(isFullscreen);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const supported = Boolean(
    (typeof root.requestFullscreen === 'function' && typeof doc.exitFullscreen === 'function' && doc.fullscreenEnabled !== false) ||
    (root.webkitRequestFullscreen && doc.webkitExitFullscreen && doc.webkitFullscreenEnabled !== false),
  );

  useEffect(() => {
    const sync = () => { setActive(isFullscreen()); setError(''); };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  async function toggle() {
    if (pending || !supported) return;
    setPending(true); setError('');
    try {
      // Call inside the original click/tap gesture; do not start gameplay or request pointer lock.
      if (isFullscreen()) {
        if (doc.fullscreenElement && doc.exitFullscreen) await doc.exitFullscreen();
        else await doc.webkitExitFullscreen?.();
      } else if (root.requestFullscreen && doc.fullscreenEnabled !== false) {
        await root.requestFullscreen();
      } else {
        await root.webkitRequestFullscreen?.();
      }
      setActive(isFullscreen());
    } catch {
      setError('Браузер запретил полный экран. Попробуйте открыть игру в отдельной вкладке.');
    } finally {
      setPending(false);
    }
  }

  return <>
    <button onClick={toggle} disabled={!supported || pending} aria-pressed={active}
      aria-label={active ? 'Выйти из полного экрана' : 'На весь экран'}>
      <span>{active ? 'Выйти из полного экрана' : 'На весь экран'}</span><span aria-hidden="true">{active ? '⊡' : '⛶'}</span>
    </button>
    {!supported && <p className="menu-footnote" role="status">Полный экран недоступен в этом браузере.</p>}
    {error && <p className="menu-footnote" role="alert">{error}</p>}
  </>;
}
