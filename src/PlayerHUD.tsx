import type { GameStatus } from './game/Game';
import { ITEM_DEFINITIONS } from './game/Inventory';

export function PlayerHUD({status}:{status:GameStatus}) {
  const lab=status.lab;
  return <>
    <section className="hud-vitals" aria-label="Состояние игрока">
      <div className="hud-stat"><span>HP</span><b>{Math.ceil(status.health)}<small>/{status.maxHealth}</small></b><div role="meter" aria-label="Health" aria-valuenow={status.health} aria-valuemin={0} aria-valuemax={status.maxHealth}><i style={{width:`${status.health/status.maxHealth*100}%`}}/></div></div>
      <div className={`hud-stat ${status.exhausted?'exhausted':''}`}><span>СИЛЫ</span><b>{Math.ceil(status.stamina)}<small>/{status.maxStamina}</small></b><div role="meter" aria-label="Stamina" aria-valuenow={status.stamina} aria-valuemin={0} aria-valuemax={status.maxStamina}><i style={{width:`${status.stamina/status.maxStamina*100}%`}}/></div></div>
      {status.equipment.owned&&<div className="hud-stat battery-stat"><span>БАТАРЕЯ</span><b>{Math.ceil(status.equipment.charge)}% <small>{status.flashlight?'ВКЛ':'ВЫКЛ'}</small></b><div role="meter" aria-label="Заряд батареи" aria-valuenow={status.equipment.charge} aria-valuemin={0} aria-valuemax={100}><i style={{width:`${status.equipment.charge}%`}}/></div></div>}
      {(status.secondChance.regen>0||status.secondChance.stamina>0)&&<small className="hud-effect">Второй шанс · {Math.ceil(Math.max(status.secondChance.regen,status.secondChance.stamina))} с</small>}
    </section>
    <aside className="hud-context" aria-label="Игровые показатели" data-game-ui>
      {lab?.flight&&<span>КОРПУС {lab.hull}/100 · ВОЛНА {lab.wave}/3</span>}
      {lab&&lab.flight&&<label>Нагрев <meter aria-label="Перегрев бортового орудия" value={lab.heat}/></label>}
      {lab&&lab.lock>0&&<span className="hud-alert">ПЕРЕГРЕВ · {lab.lock.toFixed(1)} с</span>}
      {lab&&lab.charge>0&&<label>Заряд <meter aria-label="Заряд выстрела" value={lab.charge}/></label>}
      {lab&&lab.station!==null&&<span>Зарядная станция · {Math.floor(lab.station*20)}/20 с</span>}
      {lab&&lab.warmup>0&&lab.warmup<90&&<span>ПРОГРЕВ {Math.floor(lab.warmup)}/90 с</span>}
      {lab&&lab.guardian!==null&&<span>СТРАЖ · {Math.ceil(lab.guardian)}/400 HP</span>}
      {status.forestStatus&&/Эффект \d+с/.test(status.forestStatus)&&<span>{status.forestStatus.match(/Эффект \d+с/)?.[0]}</span>}
      {status.store&&(status.store.card||status.store.battery)&&<span>{[status.store.card?'Пропуск получен':'',status.store.battery?'Аккумулятор получен':''].filter(Boolean).join(' · ')}</span>}
      {status.store?.cutting&&<span>Пиление · −3/с</span>}
      {status.vehicle.driving&&<span>{Math.round(Math.abs(status.vehicle.speed)*3.6)} км/ч · {status.vehicle.engine==='off'?'МОТОР ВЫКЛ':'МОТОР ВКЛ'}</span>}
    </aside>
    {lab?.flash===1&&<div className="lab-white-flash"/>}{lab?.hit&&<div className="lab-hit-confirm">×</div>}
    <div className="hud-messages" aria-live="polite" aria-atomic="true" data-game-ui>
      {status.subtitle&&<section className={`hud-dialogue ${status.subtitle.compact?'hud-bark':''}`}><strong>{status.subtitle.speaker}</strong><p>{status.subtitle.text}</p></section>}
      {!status.subtitle&&status.questNotice&&<aside className="hud-quest-notice"><strong>{status.questNotice.title}</strong><p>{status.questNotice.text}</p></aside>}
      {(status.target||status.interaction)&&<div className="interaction-prompt"><kbd>E</kbd><div><span className="eyebrow">{status.interaction?'ДЕЙСТВИЕ':'ПОДОБРАТЬ'}</span><span>{status.interaction??(status.target?ITEM_DEFINITIONS[status.target].name:'')}</span></div></div>}
      {!status.subtitle&&status.notice!==status.campaign.objective&&status.notice&&<div className="action-notice">{status.notice}</div>}
      {status.reward&&<aside className="hud-reward" role="status"><strong>{status.reward.title}</strong><p>{status.reward.description}</p></aside>}
      {status.achievement&&<aside className="hud-achievement" role="status"><strong>{status.achievement.title}</strong><p>{status.achievement.description}</p></aside>}
      {status.restProgress!==null&&<label className="hud-rest">Бурмалдение <meter aria-label="Восстановление в хаммаме" value={status.restProgress}/></label>}
    </div>
  </>;
}
