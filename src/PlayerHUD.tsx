import type { GameStatus } from './game/Game';
import { ITEM_DEFINITIONS, type ItemId } from './game/Inventory';
import { ASSETS } from './game/assets';

export function PlayerHUD({ status }: { status: GameStatus }) {
  return <>
    <section className="player-hud" aria-label="Player status and supplies">
      <div className="vitals">
        <div className="stat-heading"><span>HP</span><span>{Math.ceil(status.health)} <span className="stat-max">/ {status.maxHealth}</span></span></div>
        <div className="stat-track" role="meter" aria-label="Health" aria-valuenow={status.health} aria-valuemin={0} aria-valuemax={status.maxHealth}><div style={{ width: `${status.health / status.maxHealth * 100}%` }} /></div>
        <div className={`stat-heading stamina-heading ${status.exhausted ? 'is-exhausted' : ''}`}><span>{status.exhausted ? 'STAMINA · RECOVERING' : 'STAMINA'}</span><span>{Math.ceil(status.stamina)} <span className="stat-max">/ {status.maxStamina}</span></span></div>
        <div className={`stat-track stamina-track ${status.exhausted ? 'is-exhausted' : ''}`} role="meter" aria-label="Stamina" aria-valuenow={status.stamina} aria-valuemin={0} aria-valuemax={status.maxStamina}><div style={{ width: `${status.stamina / status.maxStamina * 100}%` }} /></div>
        <div className={`flashlight-readout ${status.flashlight ? 'light-on' : ''}`}><span className="light-icon" aria-hidden="true">◁</span><span>FLASHLIGHT {status.flashlight ? 'ON' : 'OFF'}</span><kbd>F</kbd></div>
      </div>
      <div className="supply-list" aria-label="Collected canned goods">
        {(Object.keys(ITEM_DEFINITIONS) as ItemId[]).map(id => {
          const item = ITEM_DEFINITIONS[id];
          return <div className={`supply ${status.inventory[id] === 0 ? 'supply-empty' : ''}`} key={id}>
            <img src={ASSETS.items[id]} alt="" /><div><div className="supply-name" lang="ru">{item.name}<span className="supply-count">×{status.inventory[id]}</span></div><div className="supply-effect"><kbd>{item.key}</kbd> consume <span>+{item.amount} {item.stat === 'health' ? 'HP' : 'stamina'}</span></div></div>
          </div>;
        })}
      </div>
    </section>
    <div className="interaction-area" aria-live="polite" aria-atomic="true">
      {status.target && <div className="interaction-prompt"><kbd>E</kbd><div><span className="eyebrow">PICK UP</span><span lang="ru">{ITEM_DEFINITIONS[status.target].name}</span></div></div>}
      {status.notice && <div className="action-notice">{status.notice}</div>}
    </div>
  </>;
}
