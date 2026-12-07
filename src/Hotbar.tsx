import { useEffect, useRef, type CSSProperties } from 'react';
import type { HotbarId, HotbarSnapshot } from './game/Hotbar';
import crowbar from '../assets/hotbar/crowbar.png';
import saw from '../assets/hotbar/saw.png';
import plasma from '../assets/hotbar/plasma.png';
import vkusnost from '../assets/hotbar/vkusnost.png';
import meat from '../assets/hotbar/meat.png';
import ordinary from '../assets/hotbar/ordinary.png';
import golden from '../assets/hotbar/golden.png';
import universal from '../assets/hotbar/universal.png';
import chequshka from '../assets/hotbar/chequshka.png';
import infusion from '../assets/hotbar/infusion.png';
import flashlight from '../assets/hotbar/flashlight.png';
import battery from '../assets/hotbar/battery.png';
const icons:Record<HotbarId,string>={crowbar,saw,plasma,vkusnost,meat,ordinary,golden,universal,chequshka,infusion,flashlight,battery};

export function Hotbar({bar,touch,onSelect,onUse}:{bar:HotbarSnapshot;touch:boolean;onSelect:(id:HotbarId)=>void;onUse:()=>void}) {
  const viewport=useRef<HTMLDivElement>(null);
  const index=bar.slots.findIndex(slot=>slot.id===bar.selected);
  const selected=bar.slots[index];
  const slotOrder=bar.slots.map(slot=>slot.id).join();
  useEffect(()=>{
    const view=viewport.current;
    if(!view)return;
    const scroll=(resizing=false)=>{
      const slot=view.querySelector<HTMLElement>('[aria-pressed="true"]');
      if(!slot)return;
      const left=slot.offsetLeft,right=left+slot.offsetWidth;
      const behavior=resizing||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
      if(left<view.scrollLeft)view.scrollTo({left,behavior});
      else if(right>view.scrollLeft+view.clientWidth)view.scrollTo({left:right-view.clientWidth,behavior});
    };
    scroll();
    const observer=new ResizeObserver(()=>scroll(true));observer.observe(view);
    return ()=>observer.disconnect();
  },[bar.selected,slotOrder]);
  return <section className={`hotbar ${touch?'hotbar-touch':''}`} aria-label="Хотбар" data-game-ui
    onPointerDown={e=>e.stopPropagation()} onMouseDown={e=>{e.preventDefault();e.stopPropagation();}} onContextMenu={e=>e.preventDefault()}>
    <div className="hotbar-caption" aria-live="polite"><strong>{selected?.name??'Снаряжение'}</strong>{selected?.detail&&<span>{selected.detail}</span>}{!touch&&selected&&<small>{selected.kind==='weapon'?'ЛКМ · атака':`${selected.key} · использовать`}</small>}</div>
    <div className="hotbar-row">
      <div className="hotbar-viewport" ref={viewport}>
        <div className="hotbar-track" role="toolbar" aria-label="Оружие и предметы" style={{'--selected':Math.max(0,index)} as CSSProperties}>
          {index>=0&&<i className="hotbar-selection" aria-hidden="true"/>}
          {bar.slots.map(slot=><button key={slot.id} type="button" className={`hotbar-slot${slot.count===0?' hotbar-empty':''}`} data-slot={slot.id}
            aria-label={`${slot.name}${slot.count!==undefined?`, ${slot.count}x`:''}`} aria-pressed={slot.id===bar.selected}
            title={`${slot.name}${slot.detail?` · ${slot.detail}`:''} [${slot.key}]`} onClick={()=>onSelect(slot.id)}>
            <img src={icons[slot.id]} alt="" draggable={false}/>
            {slot.count!==undefined&&<span className="hotbar-count">{slot.count}x</span>}
            {!touch&&<kbd>{slot.key}</kbd>}{!touch&&slot.secondaryKey&&<kbd className="hotbar-secondary-key">{slot.secondaryKey}</kbd>}
            {slot.badge&&<span className="hotbar-badge">{slot.badge}</span>}
            {slot.meter!==undefined&&<span className={`hotbar-meter ${slot.meterLabel?.includes('Перегрев')?'heat-meter':''}`} role="meter" aria-label={slot.meterLabel} aria-valuenow={Math.round(slot.meter*100)} aria-valuemin={0} aria-valuemax={100}><i style={{width:`${Math.min(100,Math.max(0,slot.meter*100))}%`}}/></span>}
          </button>)}
        </div>
      </div>
      {touch&&<button className="hotbar-use" disabled={!selected||selected.kind==='weapon'||selected.count===0} onClick={onUse} aria-label="Использовать выбранный предмет">Исполь-<br/>зовать</button>}
    </div>
  </section>;
}
