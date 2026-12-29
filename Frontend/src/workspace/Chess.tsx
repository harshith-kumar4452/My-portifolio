import { Chess, SQUARES, type Square, type Move } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { withStage } from "./bus";
import { budget } from "@/lib/budget";
import type { Table } from "./table";

const symbols = {p:"♟", n:"♞", b:"♝", r:"♜", q:"♛", k:"♚"};
const names = {p:"pawn", n:"knight", b:"bishop", r:"rook", q:"queen", k:"king"};
const value = {p:1,n:3,b:3,r:5,q:9,k:100};
const gain = (m:Move) => (m.captured ? value[m.captured]:0)+(m.promotion?value[m.promotion]-1:0);

function reply(game:Chess) {
  // A one-reply lookahead avoids most hanging pieces.
  let best = -Infinity, answer = "";
  for (const m of game.moves({verbose:true})) {
    game.move(m);
    const responses = game.moves({verbose:true});
    const score = game.isCheckmate() ? 1000 : gain(m)-Math.max(0,...responses.map(gain))
      + (game.inCheck()?.35:0) + (/[de][45]/.test(m.to)?.25:0) + Math.random()*.15;
    game.undo();
    if(score>best){best=score; answer=m.san;}
  }
  return answer;
}

function Reset({reset}:{reset:()=>void}){
  const timer = useRef<number|undefined>(undefined);
  const [holding,hold]=useState(false),[ask,confirm]=useState(false);
  function cancel(){clearTimeout(timer.current);hold(false);}
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  return <button className="restart" data-hold={holding} onPointerDown={e=>{
    if(e.button!==0)return;
    cancel();hold(true);
    timer.current=window.setTimeout(()=>{cancel();reset();},950);
  }} onPointerCancel={cancel} onPointerLeave={cancel} onPointerUp={cancel}
    onBlur={()=>{cancel();confirm(false);}} onClick={e=>{
      if(e.detail===0){if(ask)reset();confirm(!ask);}
    }} onKeyDown={e=>{if(e.key==="Escape")confirm(false);}}>
    <svg width="20" height="20" aria-hidden><circle cx="10" cy="10" r="8" pathLength="1"/></svg>
    {ask?"Confirm reset":"Hold to reset"}
  </button>;
}

export default function Board({active}:{active:boolean}){
  const [history,set]=useState<string[]>([]), [pick,select]=useState<Square|null>(null);
  const [hover,point]=useState<Square|null>(null), [promotion,promote]=useState<Square|null>(null);
  const game=useMemo(()=>{const g=new Chess();history.forEach(m=>g.move(m));return g;},[history]);
  const [table,ready]=useState<Table|null>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>withStage(stage=>stage.position(game.board().flat())),[game]);
  const waiting=game.turn()==="b"&&!game.isGameOver();
  const moves=pick?game.moves({square:pick,verbose:true}):[];
  useEffect(()=>{
    let gone=false, view:Table|undefined;
    const el=canvas.current!;
    const lost=()=>ready(null);
    el.addEventListener("webglcontextlost",lost);
    const quality=budget();
    if(quality) import("./table").then(({make})=>{
      if(!gone){view=make(canvas.current!,quality);ready(view);}
    }).catch(()=>{ /* The same squares work without WebGL. */ });
    return ()=>{gone=true;el.removeEventListener("webglcontextlost",lost);view?.dispose();};
  },[]);
  useEffect(()=>{
    if(!active||!table)return;
    function paint(){table?.update(game,pick,hover);}
    paint();
    const observer=new MutationObserver(paint);
    observer.observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
    return ()=>observer.disconnect();
  },[table,active,game,pick,hover]);
  useEffect(()=>{
    if(!waiting||!active)return;
    const id=setTimeout(()=>{const san=reply(game);set(prev=>[...prev,san]);},400);
    return ()=>clearTimeout(id);
  },[game,waiting,active]);
  function choose(to:Square, piece?:string){
    if(waiting||game.isGameOver())return;
    const move=moves.find(m=>m.to===to && (!piece||m.promotion===piece));
    promote(null);
    if(move?.promotion&&!piece){promote(to);return;}
    if(move){set([...history,move.san]);select(null);}
    else select(game.get(to)?.color==="w"&&to!==pick?to:null);
  }
  return <div className="chess">
    <div className="wood" data-gl={!!table}>
      <canvas ref={canvas} aria-hidden/>
      <div className="squares" onPointerLeave={()=>point(null)}>
        {SQUARES.map(s=>{
          const p=game.get(s);
          return <button key={s} aria-label={s+(p?" "+(p.color==="w"?"white ":"black ")+names[p.type]:"")}
            aria-pressed={pick===s} data-legal={moves.some(m=>m.to===s)||undefined}
            data-side={p?.color} onPointerEnter={()=>point(s)} onClick={()=>choose(s)}
            onKeyDown={e=>{
              const step:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8};
              const delta=step[e.key];if(!delta)return;
              e.preventDefault();
              (e.currentTarget.parentElement!.children[SQUARES.indexOf(s)+delta] as HTMLElement)?.focus();
            }}>{!table&&p?symbols[p.type]:null}</button>;
        })}
      </div>
    </div>
    <div role="status">{game.isCheckmate()?game.turn()==="b"?"Checkmate · You win":"Checkmate · Black wins":game.isDraw()?"Draw":waiting?"Black is thinking…":(game.inCheck()?"Check · ":"")+"You play white · "+(pick?"Choose a destination":"Select a piece")}</div>
    {promotion&&<div>Promote to {(["q","r","n","b"] as const).map(k=><button className="btn" key={k} onClick={()=>choose(promotion,k)}>{names[k]}</button>)}</div>}
    {history.length>0&&<div className="moves"><span>{history.slice(-4).join(" · ")}</span><Reset reset={()=>{set([]);select(null);promote(null);}}/></div>}
  </div>;
}
