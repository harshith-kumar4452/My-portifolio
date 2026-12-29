"use client";
import { withStage } from "./bus";
import dynamic from "next/dynamic";
import { useEffect, useState, type CSSProperties } from "react";
import { Heart } from "lucide-react";

const Chess = dynamic(()=>import("./Chess"), { ssr:false, loading:()=> <div className="wood loading" role="status">Setting up the pieces…</div> });
const books = [
  ["64 squares", "Chess Fundamentals", "José Raúl Capablanca", "#873f2a", "Start with the endgame. With just a few pieces left, a single tempo can decide whether a pawn promotes."],
  ["The machine", "The Time Machine", "H. G. Wells", "#284d4c", "A traveller visits the distant future and discovers two very different societies. What did progress mean for each of them?"],
  ["Wonderland", "Alice’s Adventures in Wonderland", "Lewis Carroll", "#373956", "A rabbit hole leads into a world where words keep changing meaning. Look for the logic puzzles hidden in the dialogue."],
  ["The valley", "The Lost World", "Arthur Conan Doyle", "#6a502b", "An expedition sets out to prove an extraordinary claim. Watch how the explorers try to bring back evidence."],
  ["The sea", "Twenty Thousand Leagues Under the Seas", "Jules Verne", "#285375", "A submarine is both a laboratory and a prison. The story asks how much freedom an invention can give its creator."],
];
const notes = [
  ["Think. Build. Iterate.", "Maarg compares the cost of a delay with the cost of a detour. Open the planning flow to follow a parcel.", "/projects/maarg"],
  ["Learning never stops.", "My two degrees run side by side. One focuses on computer science, the other on data science.", "#education"],
  ["Beyond code", "Former Vice Chair – CSI SBC, VNR VJIET. I helped coordinate events for our technical community.", "#leadership"],
];
const editions = [33870,35,11,139,164];

function Reading({active}:{active:boolean}) {
  const [index, select] = useState<number|null>(null);
  const book = index === null ? null : books[index];
  useEffect(()=>withStage(stage=>stage.reading(active ? book?.[3] ?? "#38575e" : null)),[book,active]);
  return <div className="reading">
    <div className="bookcase">{books.map(([spine,title,author,color],i)=>
      <button type="button" key={title} aria-label={title} aria-pressed={index===i}
        style={{"--cover":color, "--height":[89,97,84,93,87][i]+"%"} as CSSProperties}
        onClick={()=>select(index===i?null:i)}>
        <b>{spine}</b><i>{title}<small>{author}</small></i>
      </button>)}</div>
    <div aria-live="polite">{book ? <><h3>{book[1]}</h3><small>{book[2]}</small><p>{book[4]}</p>
      <div className="links">
        <a className="btn solid" href={"https://www.gutenberg.org/ebooks/"+editions[index!]} target="_blank" rel="noopener noreferrer">Read on Project Gutenberg ↗</a>
        <button className="btn" onClick={()=>select(null)}>Return to shelf</button>
      </div></> : <p>Reading suggestions · Choose a spine to open a book.</p>}</div>
  </div>;
}

export function Hobbies({ sections }: { sections: string[] }) {
  const [play, game] = useState(false), [loaded, load] = useState(false);
  const [liked, like] = useState(false), [note, pin] = useState(-1);

  useEffect(()=>{
    const init=requestAnimationFrame(()=>{try { like(localStorage.getItem("hk-like")==="yes"); } catch {}});
    const follow = () => { if(location.hash==="#notes") pin(0); };
    follow(); addEventListener("hashchange",follow);
    return ()=>{cancelAnimationFrame(init);removeEventListener("hashchange",follow);};
  },[]);
  const visibleNotes = notes.filter(([, , href]) => !href.startsWith("#") || sections.includes(href.slice(1)));
  return <section id="hobbies" data-scene="hobbies" className="scene hobbies" data-side="left">
    <div className="stop"><div className="words">
      <h2>After hours</h2>
      <p className="corner-caption">Take a seat by the window. Pick a book or play a game of chess.</p>
      <div className="hobby-tabs" data-play={play} role="group" aria-label="Hobbies">
        <button aria-pressed={!play} onClick={()=>game(false)}>Reading</button>
        <button aria-pressed={play} onClick={()=>{load(true); game(true);}}>Chess</button>
      </div>
      <div hidden={play} className="corner"><Reading active={!play}/></div>
      <div hidden={!play} className="corner">{loaded && <Chess active={play}/>}</div>
      <div id="notes" className="papers">{visibleNotes.map(([title],i)=><button key={title} aria-expanded={note===i} onClick={()=>pin(note===i?-1:i)}>{title}</button>)}</div>
      {note>=0 && <p className="unfold">{visibleNotes[note][1]} <a href={visibleNotes[note][2]}>Take a look ↗</a></p>}
      <button className="appreciate" aria-pressed={liked} onClick={()=>{
        try {localStorage.setItem("hk-like",liked?"no":"yes");}catch{}
        like(!liked);
      }}><i><Heart/><Heart/></i>{liked?"Liked on this device":"Like this workspace"}</button>
    </div></div>
  </section>;
}
