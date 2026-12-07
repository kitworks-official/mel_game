import { FullscreenButton } from './FullscreenButton';
import { TouchControls } from './TouchControls';
import { isTouchDevice } from './game/TouchDevice';
import {FLOOR_CHOICES,type FloorId} from './game/campaign/FloorSelection';
import {ForestMinimap} from './ForestMinimap';
import { FOREST_ASSETS } from './game/assets';
import { useEffect, useRef, useState } from 'react';
import { Game, INITIAL_GAME_STATUS, type GameStatus } from './game/Game';
import { PlayerHUD } from './PlayerHUD';

const controls = [
  ['WASD', 'передвижение'], ['Мышь', 'обзор'], ['Пробел', 'прыжок'], ['Shift', 'бег'], ['F', 'фонарь'], ['B', 'батарейка'], ['E', 'взаимодействие'], ['1 / 2', 'еда'], ['Esc', 'пауза'],
];
const drivingControls = [
  ['W', 'газ'], ['S', 'тормоз / назад'], ['A / D', 'руль'], ['Мышь', 'обзор'], ['Пробел', 'ручной тормоз'], ['R', 'зажигание'], ['E', 'выйти'], ['Esc', 'пауза'],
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
  const [touchDevice] = useState(isTouchDevice);
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [visited, setVisited] = useState(false);
  const [entering, setEntering] = useState(false);
  const [menuPage,setMenuPage]=useState<'main'|'help'|'settings'|'floors'>('main');
  const [changingFloor,setChangingFloor]=useState(false);
  const [error, setError] = useState('');
  const [fatal, setFatal] = useState(false);
  const [status, setStatus] = useState<GameStatus>(INITIAL_GAME_STATUS);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    let instance: Game | undefined;
    const lockChange = () => {
      const active = instance?.playing ?? false;
      setLocked(active); setEntering(false);
      if (active) { setVisited(true); setMenuPage('main'); setError(''); }
      else button.current?.focus();
    };
    const lockError = () => {
      setEntering(false);
      setError('Mouse capture was blocked. Click Start/Continue again, or open the preview in a new tab.');
    };
    const contextLost = (event: Event) => {
      event.preventDefault(); game.current?.pause(); setFatal(true);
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
    window.addEventListener('gameplaychange', lockChange);
    document.addEventListener('pointerlockerror', lockError);
    return () => {
      alive = false;
      document.removeEventListener('pointerlockchange', lockChange);
      window.removeEventListener('gameplaychange', lockChange);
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

  async function selectFloor(id:FloorId){
    if(!game.current||changingFloor)return;
    const floor=FLOOR_CHOICES.find(f=>f.id===id)!;
    if(!window.confirm(`Начать этаж «${floor.title}» с начала? Текущее сохранение будет заменено.`))return;
    setError('');setChangingFloor(true);
    try{await game.current.selectFloor(id);setMenuPage('main');}
    catch(cause){game.current?.pause();setError(cause instanceof Error?cause.message:'Не удалось войти на этаж. Попробуйте «Продолжить».');}
    finally{setChangingFloor(false);setEntering(false);}
  }

  return <main className={`app ${locked ? 'is-playing' : ''} ${status.sprinting ? 'is-sprinting' : ''} ${status.journalOpen?'quest-reading':''}`}>
    <div className="game-viewport" ref={host} style={{ filter: status.campaign.phase === 'awakening' && locked ? `blur(${status.campaign.blackout * 4}px)` : undefined }} />
    {changingFloor&&<div className="floor-loading" role="status">Подготовка этажа…</div>}
    <div className="film-grain" aria-hidden="true" />
    <div className="edge-shade" aria-hidden="true" />
    {locked && <header className="masthead">
      <div className="identity">
        <svg className="identity-mark" viewBox="0 0 30 34" fill="none" aria-hidden="true"><path d="M1 33V1h8v32m6 0V9h6v24m6 0V1h2v32M0 33h30" stroke="currentColor" /><path d="M4 5h2m-2 5h2m-2 5h2m-2 5h2m-2 5h2m11-12h1m-1 5h1m-1 5h1m-1 5h1" stroke="currentColor" /></svg>
        <div><div className="wordmark" lang="ru">МУРИНО</div><div className="eyebrow brand-caption">МЕЖСЕЗОННЫЙ ПОЕЗД</div></div>
      </div>
      <div className="conditions"><div className="eyebrow"><span className="status-dot" />{status.campaign.phase === 'lab' ? 'НАУЧНЫЙ КОМПЛЕКС' : status.campaign.phase === 'store' ? 'СВЕТОФОР' : status.campaign.phase === 'forest' ? 'ЛЕС БУРМАЛДЫ' : status.campaign.phase === 'chapter1' ? 'МУРИНО' : 'PROLOGUE'}</div><div className="weather">Leningrad Oblast <span> / </span> Low visibility</div>{locked && <div className="audio-readout eyebrow">M · {status.audio.muted ? 'MUTED' : status.audio.status === 'ready' ? 'AUDIO ON' : status.audio.status === 'loading' ? 'AUDIO LOADING' : 'AUDIO LIMITED'}</div>}{locked && <div className="location-readout eyebrow">{status.location}</div>}</div>
    </header>}

    {!locked && !status.journalOpen && !status.mapOpen && <section className={`journey-menu ${visited?'pause-menu':'main-menu'} theme-${status.campaign.phase==='forest'?'hammam':'space'}`} aria-label={visited ? 'Пауза' : 'Главное меню'}>
      <header className="menu-masthead"><a className="menu-brand" href="#" onClick={e=>e.preventDefault()}>МУРИНО<span>МЕЖСЕЗОННЫЙ ПОЕЗД</span></a><div className="menu-chapter"><i/>{status.campaign.phase==='lab'?'03 / НАУЧНЫЙ КОМПЛЕКС':status.campaign.phase==='store'?'02 / СВЕТОФОР':status.campaign.phase==='forest'?'01 / ЛЕС БУРМАЛДЫ':status.campaign.phase==='chapter1'?'ПРОЛОГ / МУРИНО':'ПРОЛОГ / МЕЖДУ ЭТАЖАМИ'}</div></header>
      <div className="menu-layout">
        <div className="menu-content">
          <div className="menu-kicker">{visited?'ПАУЗА · МИР ОЖИДАЕТ':status.campaign.hasSave?'ВАШЕ ПУТЕШЕСТВИЕ ПРОДОЛЖАЕТСЯ':'ИСТОРИЯ НАЧИНАЕТСЯ ЗДЕСЬ'}</div>
          <h1>{menuPage==='floors'?'Выбор этажа':menuPage==='settings'?'Настройки':menuPage==='help'?'Управление':visited?'Передышка':status.campaign.phase==='lab'?'Научный комплекс':status.campaign.phase==='store'?'Светофор':status.campaign.phase==='forest'?<>Лес<br/>Бурмалды</>:<>Между<br/>этажами</>}</h1>
          {menuPage==='main'?<>
            <p className="menu-description">{visited?'Остановитесь на минуту. По ту сторону паузы всё останется на своих местах.':status.campaign.phase==='forest'?'Среди тёмных елей ещё теплится хаммам. Вернитесь на знакомую тропу.':'За окном — звёзды. Впереди — остановка, которой нет в расписании.'}</p>
            <nav className="menu-actions" aria-label="Действия меню">
              <button ref={button} onClick={enter} disabled={!ready || entering || changingFloor || fatal} className="menu-primary" aria-label={visited?'Resume':status.campaign.hasSave?'Continue campaign':'Start campaign'}><span>{fatal?'Не удалось загрузить':!ready?'Подготовка путешествия…':changingFloor?'Подготовка этажа…':entering?'Входим…':visited?'Продолжить':status.campaign.hasSave?'Продолжить путь':'Новая игра'}</span><span aria-hidden="true">↗</span></button>
              {['forest','store'].includes(status.campaign.phase)&&<button onClick={()=>game.current?.openJournal()}>Журнал заданий <span>↗</span></button>}
              <button disabled={!ready||changingFloor||fatal} onClick={()=>setMenuPage('floors')}>Выбор этажа <span aria-hidden="true">↗</span></button>
              <FullscreenButton />
              <button onClick={()=>setMenuPage('settings')}>Настройки <span aria-hidden="true">+</span></button>
              <button onClick={()=>setMenuPage('help')}>Управление <span aria-hidden="true">?</span></button>
              {(visited||status.campaign.hasSave)&&<button className="menu-reset" onClick={()=>{if(window.confirm('Начать новую игру? Сохранённый прогресс и снаряжение будут сброшены.'))game.current?.resetCampaign();}}>Начать заново</button>}
            </nav>
          </>:<div className="menu-subpage">
            <button className="menu-back" onClick={()=>setMenuPage('main')}>← Назад</button>
            {menuPage==='floors'?<><p className="menu-description">Начните любой из доступных этажей. Выбранная глава запускается с начала и заменяет текущее сохранение; настройки звука сохраняются.</p><nav className="floor-choices" aria-label="Доступные этажи">{FLOOR_CHOICES.map(floor=><button key={floor.id} disabled={!ready||changingFloor||fatal} onClick={()=>selectFloor(floor.id)} aria-label={`Начать этаж: ${floor.title}`}><span className="floor-number">{floor.number}</span><span><strong>{floor.title}</strong><small>{floor.description}</small></span><span aria-hidden="true">↗</span></button>)}</nav></>:menuPage==='help'?<><p>Пешком</p><dl className="help-bindings">{[...controls.slice(0,8),['3 / ЛКМ','монтировка'],['4 / 5 / 6','Шляпности'],['7 / 8','чекушка / настой'],['J','журнал'],['G','развернуть карту'],['M','звук'],['Esc','пауза']].map(([key,action])=><div key={key}><dt><kbd>{key}</kbd></dt><dd>{action}</dd></div>)}</dl><details><summary>За рулём</summary><dl className="help-bindings">{drivingControls.map(([key,action])=><div key={key}><dt><kbd>{key}</kbd></dt><dd>{action}</dd></div>)}</dl></details><p className="menu-footnote">Некоторые действия доступны после получения предмета. На телефоне используйте левый стик, свайп справа и кнопки действий; на ПК — клавиатуру и мышь.</p></>:<div className="menu-settings">
              <p>Звук</p>{([['musicVolume','Музыка'],['effectsVolume','Эффекты и голоса'],['engineVolume','Двигатель']] as const).map(([key,label])=><label key={key}>{label}<output>{Math.round(status.audio[key]*100)}%</output><input aria-label={label} type="range" min="0" max="1" step="0.01" value={status.audio[key]} onChange={e=>game.current?.setAudioSettings({[key]:Number(e.target.value)})}/></label>)}
              <button aria-pressed={status.audio.muted} onClick={()=>game.current?.setAudioSettings({muted:!status.audio.muted})}>{status.audio.muted?'Включить звук':'Выключить звук'}</button>
              <p className="menu-footnote">Оригинальные записи и OST. Звук включается после входа в игру. Фоновые события меню беззвучны.</p>
              {['unavailable','partial','blocked'].includes(status.audio.status)&&<p role="status" className="audio-warning">Часть звука недоступна или заблокирована браузером. Продолжите игру, чтобы повторить запуск.</p>}
            </div>}
          </div>}
          {error&&<p className="error-message" role="alert">{error}</p>}
        </div>
        <aside className="menu-right" aria-label={visited?'Карта местности':'Место остановки'}>
          {visited&&status.forestMap?<><div className="menu-kicker">01 / ПОЛЕВЫЕ ЗАПИСИ</div><ForestMinimap map={status.forestMap} expanded/><p className="map-caption">{status.forestMap.unlocked?(status.campaign.phase==='lab'?'Схема комплекса · известные зоны':status.campaign.phase==='store'?'Схема магазина · отделы и выбранная цель':'План леса · известные ориентиры и выбранная цель'):'Пока на плане только ваше положение и направление взгляда'}</p></>:visited&&status.campaign.phase==='chapter1'?<><CourtyardPlan/><p className="map-caption">Схема двора · Мурино</p></>:<div className="menu-scene-caption"><span>{status.campaign.phase==='forest'?'01':'00'}</span><div><strong>{status.campaign.phase==='forest'?'Тихий свет в лесу':'Вне расписания'}</strong><p>{status.campaign.phase==='forest'?'Хаммам · Лес Бурмалды':'Межсезонный поезд · Пролог'}</p></div></div>}
        </aside>
      </div>
      <footer className="menu-footer"><span>{visited?'Прогресс сохраняется в контрольных точках':'Одиночное путешествие · От первого лица'}</span><span>{status.campaign.hasSave?'Локальное сохранение':'Новый путь'} <i/></span></footer>
    </section>}

    {locked && !status.campaign.cinematic && <><PlayerHUD status={status} /><div className="reticle" aria-hidden="true" /><div className={`walk-status eyebrow ${status.vehicle.driving ? 'while-driving' : ''}`}><span className="walk-indicator" />{status.vehicle.driving ? 'IN DRIVER SEAT' : status.sprinting ? 'SPRINTING' : 'EXPLORING'}<span className="distance">{String(Math.floor(status.distance)).padStart(3, '0')} M WALKED</span></div></>}
    {locked && status.campaign.cinematic && <div className="cinematic-status eyebrow">{status.campaign.phase === 'train' ? 'МЕЖСЕЗОННЫЙ ПОЕЗД' : status.subtitle ? '' : status.campaign.phase === 'awakening' ? '' : status.campaign.phase === 'lab' ? 'НАУЧНЫЙ КОМПЛЕКС' : status.campaign.phase === 'store' ? 'СВЕТОФОР' : status.campaign.phase === 'forest' ? 'ЛЕС БУРМАЛДЫ' : 'ЛИФТ'}<span>ESC — PAUSE</span></div>}
    {locked && status.forestMap && <ForestMinimap map={status.forestMap} onExpand={()=>game.current?.openMap()}/>}
    {locked && status.campaign.objective && <div className="campaign-objective eyebrow">{status.campaign.objective}</div>}
    {locked && status.restProgress !== null && <div className="rest-indicator" role="status"><span>БУРМАЛДЕНИЕ</span><div><i style={{width:`${status.restProgress*100}%`}} /></div><small>Тепло · пар · восстановление</small></div>}
    {locked && status.achievement && <aside key={status.achievement.id} className="achievement-toast" role="status"><span className="achievement-icon">{status.achievement.icon}</span><div><small>Достижение получено</small><strong>{status.achievement.title}</strong><p>{status.achievement.description}</p></div></aside>}
    {locked && status.reward && <aside key={status.reward.id} className="reward-toast" role="status"><small>Получено улучшение</small><strong>{status.reward.title}</strong><p>{status.reward.description}</p><span>J — журнал и постоянные улучшения</span></aside>}
    {status.questLog.length>0 && status.journalOpen && <aside className="forest-journal quest-log" aria-label="Журнал заданий"><header><h2>{status.campaign.phase==='lab'?'Задания научного комплекса':status.campaign.phase==='store'?'Задания Светофора':'Задания леса'}</h2><button onClick={()=>{game.current?.closeJournal();void enter();}}>Вернуться в игру</button></header><p>Выберите одно задание для карты и маркера. Поисковые предметы не отмечаются. Мир на паузе.</p><button onClick={()=>game.current?.trackQuest(null)}>Снять отслеживание</button><h3>Текущие</h3>{status.questLog.filter(q=>!q.done).map(q=><article className={status.trackedQuest===q.id?'quest selected':'quest'} key={q.id}><h3>{q.title}</h3><p>{q.objective}</p><ul>{q.steps.map((s,i)=><li className={s.done?'complete':''} key={i}>{s.done?'✓':'○'} {s.title}</li>)}</ul><button aria-pressed={status.trackedQuest===q.id} onClick={()=>game.current?.trackQuest(status.trackedQuest===q.id?null:q.id)}>{status.trackedQuest===q.id?'Отслеживается · снять':'Отслеживать'}</button></article>)}<details><summary>Завершённые ({status.questLog.filter(q=>q.done).length})</summary>{status.questLog.filter(q=>q.done).map(q=><p key={q.id}>✓ {q.title}</p>)}</details><details><summary>Полевые записи и находки</summary>{status.forestJournal.map((line,i)=><p key={i}>{line}</p>)}</details></aside>}
    {locked && !status.campaign.cinematic && status.questNotice && <aside className="quest-update" role="status"><strong>{status.questNotice.title}</strong><p>{status.questNotice.text}</p></aside>}
    {locked && !status.campaign.cinematic && status.objectiveMarker && <div className={`objective-marker ${status.objectiveMarker.edge?'bearing-marker':''}`} style={{left:`${status.objectiveMarker.x}%`,top:`${status.objectiveMarker.y}%`}} aria-label="Маркер выбранной цели"><span className="objective-icon" aria-hidden="true">{status.objectiveMarker.icon}</span><strong>{status.objectiveMarker.name}</strong><span>{status.objectiveMarker.distance} м</span>{status.objectiveMarker.edge&&<small><i style={{transform:`rotate(${status.objectiveMarker.direction}deg)`}}>↑</i> {status.objectiveMarker.occluded?'За препятствием':'Вне поля зрения'}</small>}</div>}
    {status.mapOpen&&status.forestMap&&<section className="forest-map-overlay" aria-label="Большая карта"><header><h2>{status.campaign.phase==='lab'?'Научный комплекс · схема':status.campaign.phase==='store'?'Светофор · схема магазина':'Лес Бурмалды'}</h2><button onClick={()=>{game.current?.closeMap();void enter();}}>Свернуть карту · G</button></header><ForestMinimap map={status.forestMap} expanded/><p>{status.forestMap.unlocked?(status.campaign.phase==='lab'?'Схема комплекса · известные зоны':status.campaign.phase==='store'?'Схема магазина · известные отделы':'Полевой план Дода · известные места'):'На карте пока только ваше положение.'}</p></section>}

    {locked && status.subtitle && <section className={`dialogue-subtitle${status.subtitle.compact?' companion-bark':''}`} aria-live="polite"><strong>{status.subtitle.speaker}</strong><p>{status.subtitle.text}</p></section>}
    {locked && status.forestInventory && !status.campaign.cinematic && <section className="forest-inventory" aria-label="Предметы леса">
      {(['ordinary','golden','universal'] as const).map((type,i)=><span key={type}><img src={FOREST_ASSETS[type]} alt={type==='ordinary'?'Обычная Шляпность':type==='golden'?'Золотая Шляпность':'Вселенусная Шляпность'}/><kbd>{i+4}</kbd> ×{status.forestInventory![type]}</span>)}
      <small>{status.forestStatus}</small>
    </section>}
    {locked && status.campaign.warning && <div className="campaign-warning" role="alert">{status.campaign.warning}<br />Esc → Resume</div>}
    {locked&&status.store?.completed&&<section className="store-complete" role="status"><small>02 / СВЕТОФОР</small><h1>Этаж пройден</h1><p>Друн{status.forestMap?.pet?' и Бурмалдаец':''} с вами. Лифт продолжает путь.</p><button onClick={()=>game.current?.pause()}>Пауза · Esc</button></section>}
    {locked && <div className="cinematic-blackout" aria-hidden="true" style={{ opacity: status.campaign.blackout }} />}

    {touchDevice && locked && <TouchControls game={game.current!} cinematic={status.campaign.cinematic} />}
  </main>;
}
