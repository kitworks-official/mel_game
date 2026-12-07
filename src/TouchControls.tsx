import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Game } from './game/Game';

export function TouchControls({ game, cinematic }: { game: Game; cinematic: boolean }) {
  const [more, setMore] = useState(false);
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const held = useRef(new Map<number, () => void>());
  const move = useRef<{id:number;x:number;y:number}|null>(null);
  const look = useRef<{id:number;x:number;y:number}|null>(null);
  const releaseAll = () => {
    held.current.forEach(release => release()); held.current.clear();
    for (const code of ['KeyW','KeyA','KeyS','KeyD']) game.touchKey(code, false);
    move.current = look.current = null;
  };
  useEffect(() => {
    return () => releaseAll();
  }, [game, cinematic]);
  const stop = (event: ReactPointerEvent<HTMLElement>) => {
    event.preventDefault(); event.stopPropagation();
  };
  const release = (event: ReactPointerEvent<HTMLElement>) => {
    stop(event); held.current.get(event.pointerId)?.(); held.current.delete(event.pointerId);
  };
  const button = (label: string, code: string | number, className = '') => <button key={label} className={className} aria-label={label}
    onPointerDown={event => {
      stop(event); if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      event.currentTarget.setPointerCapture(event.pointerId);
      if (typeof code === 'number') game.touchAttack(code, true); else game.touchKey(code, true);
      held.current.set(event.pointerId, () => typeof code === 'number' ? game.touchAttack(code, false) : game.touchKey(code, false));
    }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{label}</button>;
  return <section className="touch-controls" aria-label="Сенсорное управление" onContextMenu={event=>event.preventDefault()}>
    <div className="touch-top" onPointerDown={stop}><button onClick={()=>game.pause()} aria-label="Пауза">Ⅱ</button>{!cinematic && <button onClick={()=>setMore(!more)} aria-expanded={more}>Действия ···</button>}</div>
    {!cinematic && <>
      <div className="touch-look" aria-label="Обзор свайпом"
        onPointerDown={event=>{stop(event);if(look.current)return;event.currentTarget.setPointerCapture(event.pointerId);look.current={id:event.pointerId,x:event.clientX,y:event.clientY};}}
        onPointerMove={event=>{const p=look.current;if(!p||p.id!==event.pointerId)return;stop(event);game.touchLook(event.clientX-p.x,event.clientY-p.y);p.x=event.clientX;p.y=event.clientY;}}
        onPointerUp={event=>{if(look.current?.id===event.pointerId)look.current=null;}}
        onPointerCancel={()=>{look.current=null;}} onLostPointerCapture={()=>{look.current=null;}}><span>Свайп — обзор</span></div>
      <div className="touch-stick" aria-label="Движение"
        onPointerDown={event=>{stop(event);if(move.current)return;event.currentTarget.setPointerCapture(event.pointerId);const r=event.currentTarget.getBoundingClientRect();move.current={id:event.pointerId,x:r.left+r.width/2,y:r.top+r.height/2};}}
        onPointerMove={event=>{const p=move.current;if(!p||p.id!==event.pointerId)return;stop(event);const dx=event.clientX-p.x,dy=event.clientY-p.y,n=Math.max(1,Math.hypot(dx,dy)/42);setStick({x:dx/n,y:dy/n});for(const [code,on] of [['KeyW',dy< -12],['KeyS',dy>12],['KeyA',dx< -12],['KeyD',dx>12]] as const)game.touchKey(code,on);}}
        onPointerUp={event=>{if(move.current?.id!==event.pointerId)return;move.current=null;setStick({x:0,y:0});for(const c of ['KeyW','KeyA','KeyS','KeyD'])game.touchKey(c,false);}}
        onPointerCancel={()=>{move.current=null;setStick({x:0,y:0});for(const c of ['KeyW','KeyA','KeyS','KeyD'])game.touchKey(c,false);}}
        onLostPointerCapture={()=>{move.current=null;setStick({x:0,y:0});for(const c of ['KeyW','KeyA','KeyS','KeyD'])game.touchKey(c,false);}}>
        <span style={{transform:`translate(${stick.x}px, ${stick.y}px)`}}>✥</span>
      </div>
      <div className="touch-actions">{button('Бег','ShiftLeft')}{button('Прыжок','Space')}{button('Присесть','ControlLeft')}{button('Действие E','KeyE')}{button('Огонь',0,'touch-fire')}{button('Заряд',2)}</div>
      {more && <div className="touch-extra" aria-label="Дополнительные действия">
        {([['Фонарь','KeyF'],['Батарея','KeyB'],['Перезарядка / мотор','KeyR'],['Монтировка','Digit3'],['Бензопила','Digit9'],['Фогоинатор','Digit0'],['Еда 1','Digit1'],['Еда 2','Digit2'],['Шляпа 4','Digit4'],['Шляпа 5','Digit5'],['Шляпа 6','Digit6'],['Чекушка','Digit7'],['Настой','Digit8'],['Карта','KeyG'],['Журнал','KeyJ'],['Звук','KeyM']] as const).map(([label,code])=>button(label,code))}
      </div>}
    </>}
  </section>;
}
