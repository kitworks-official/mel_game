import type { GameStatus } from './game/Game';
import { ITEM_DEFINITIONS, type ItemId } from './game/Inventory';
import { ASSETS } from './game/assets';

export function PlayerHUD({ status }: { status: GameStatus }) {
  return <>

    <section className="player-hud" aria-label="Player status and supplies">
      <div className="vitals">
    {(status.secondChance.regen>0||status.secondChance.stamina>0)&&<aside className="second-chance-effects" aria-label="Эффекты Второго шанса"><strong>Второй шанс</strong>{status.secondChance.regen>0&&<span>Регенерация +5 HP/с · {Math.ceil(status.secondChance.regen)} с</span>}{status.secondChance.stamina>0&&<span>Расход сил −50% · {Math.ceil(status.secondChance.stamina)} с</span>}</aside>}
        <div className="stat-heading"><span>HP</span><span>{Math.ceil(status.health)} <span className="stat-max">/ {status.maxHealth}</span></span></div>
        <div className="stat-track" role="meter" aria-label="Health" aria-valuenow={status.health} aria-valuemin={0} aria-valuemax={status.maxHealth}><div style={{ width: `${status.health / status.maxHealth * 100}%` }} /></div>
        <div className={`stat-heading stamina-heading ${status.exhausted ? 'is-exhausted' : ''}`}><span>{status.exhausted ? 'STAMINA · RECOVERING' : 'STAMINA'}</span><span>{Math.ceil(status.stamina)} <span className="stat-max">/ {status.maxStamina}</span></span></div>
        <div className={`stat-track stamina-track ${status.exhausted ? 'is-exhausted' : ''}`} role="meter" aria-label="Stamina" aria-valuenow={status.stamina} aria-valuemin={0} aria-valuemax={status.maxStamina}><div style={{ width: `${status.stamina / status.maxStamina * 100}%` }} /></div>
        <div className={`flashlight-readout ${status.flashlight ? 'light-on' : ''}`}><span className="light-icon" aria-hidden="true">◁</span><span>FLASHLIGHT {!status.equipment.owned ? 'NOT COLLECTED' : status.flashlight ? 'ON' : 'OFF'}</span><kbd>F</kbd></div>
        {(status.equipment.owned || status.equipment.spares > 0) && <div className="battery-readout"><span>BATTERY {status.equipment.owned ? `${Math.ceil(status.equipment.charge)}%` : '—'}</span><span>SPARE ×{status.equipment.spares} <kbd>B</kbd></span><div className="battery-track"><div style={{ width: `${status.equipment.charge}%` }} /></div></div>}
      </div>
      {status.lab&&<aside className="store-tools lab-tools" aria-label="Фогоинатор-3000"><strong>{status.lab.flight?'БОРТОВОЕ ОРУДИЕ':status.lab.tool==='plasma'?'ФОГОИНАТОР-3000 [0]':status.lab.tool==='saw'?'БЕНЗОПИЛА [9]':'МОНТИРОВКА [3]'}</strong>{status.lab.flight?<span>КОРПУС {status.lab.hull}/100 · ВОЛНА {status.lab.wave}/3</span>:<span>{status.lab.total>0?`КАРТРИДЖ ${status.lab.current}/${status.lab.total} · ${Math.ceil(status.lab.energy)}/40`:'ФОГОИНАТОР НЕ НАЙДЕН'} <kbd>R</kbd></span>}<div className="stat-track" role="meter" aria-label="Перегрев плазмы" aria-valuenow={status.lab.heat*100} aria-valuemin={0} aria-valuemax={100}><div style={{width:`${status.lab.heat*100}%`,background:status.lab.lock>0?'#ec6038':'#bcff27'}}/></div><small>{status.lab.lock>0?`ПЕРЕГРЕВ · ${status.lab.lock.toFixed(1)} с`:status.lab.flight?'ЛКМ — огонь · мышь — наведение':'ЛКМ — огонь · ПКМ — заряд → отпустить'}</small>{status.lab.charge>0&&<span>ЗАРЯД {Math.round(status.lab.charge*100)}%</span>}{status.lab.station!==null&&<span>СТАНЦИЯ {Math.floor(status.lab.station*20)}/20 с</span>}{status.lab.warmup>0&&status.lab.warmup<90&&<span>ПРОГРЕВ {Math.floor(status.lab.warmup)}/90 с</span>}{status.lab.guardian!==null&&<span>СТРАЖ АНГАРА · {Math.ceil(status.lab.guardian)}/400 HP</span>}</aside>}
      {status.lab?.flash===1&&<div className="lab-white-flash"/>}{status.lab?.hit&&<div className="lab-hit-confirm">×</div>}
      {status.store&&<aside className="store-tools" aria-label="Снаряжение Светофора"><strong>{status.store.tool==='saw'?'БЕНЗОПИЛА [9]':'МОНТИРОВКА [3]'}</strong><span>{status.store.cutting?'ПИЛЕНИЕ · −3/с':'Двигатель пилы выключен'}</span><div className="stat-track" role="meter" aria-label="Топливо бензопилы" aria-valuenow={status.store.fuel} aria-valuemin={0} aria-valuemax={status.store.capacity}><div style={{width:`${status.store.fuel/status.store.capacity*100}%`}}/></div><span>{Math.floor(status.store.fuel)} / {status.store.capacity} · канистры ×{status.store.cans} <kbd>R</kbd></span><small>Карта {status.store.card?'✓':'—'} · аккумулятор {status.store.battery?'✓':'—'}</small></aside>}
      <div className="supply-list" aria-label="Collected canned goods">
        {(Object.keys(ITEM_DEFINITIONS) as ItemId[]).map(id => {
          const item = ITEM_DEFINITIONS[id];
          return <div className={`supply ${status.inventory[id] === 0 ? 'supply-empty' : ''}`} key={id}>
            <img src={ASSETS.items[id]} alt="" /><div><div className="supply-name" lang="ru">{item.name}<span className="supply-count">×{status.inventory[id]}</span></div><div className="supply-effect"><kbd>{item.key}</kbd> consume <span>+{Math.round(item.amount*status.supplyMultiplier)} {item.stat === 'health' ? 'HP' : 'stamina'}</span></div></div>
          </div>;
        })}
      </div>
    </section>
    {status.vehicle.driving && <section className="driving-hud" aria-label="Bus driving status">
      <div className="eyebrow">МУРИНО / АВТОБУС</div>
      <div className="bus-speed">{Math.round(Math.abs(status.vehicle.speed) * 3.6).toString().padStart(2, '0')}<span>KM/H</span></div>
      <div className="eyebrow">{status.vehicle.speed < -0.1 ? 'REVERSE' : 'DRIVE'} <span> / </span> ENGINE {status.vehicle.engine.toUpperCase()}</div>
      <div className="driver-exit-hint">E — leave when stopped · R — ignition</div>
    </section>}
    <div className="interaction-area" aria-live="polite" aria-atomic="true">
      {(status.target || status.interaction) && <div className="interaction-prompt"><kbd>E</kbd><div><span className="eyebrow">{status.interaction ? 'INTERACT' : 'PICK UP'}</span><span lang="ru">{status.interaction ?? (status.target ? ITEM_DEFINITIONS[status.target].name : '')}</span></div></div>}
      {status.notice && <div className="action-notice">{status.notice}</div>}
    </div>
  </>;
}
