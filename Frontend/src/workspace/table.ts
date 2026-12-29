import {
  Scene, OrthographicCamera, WebGLRenderer, Mesh, Group, MeshStandardMaterial, LatheGeometry,
  CylinderGeometry, BoxGeometry, SphereGeometry, Vector2, HemisphereLight, DirectionalLight,
  PCFShadowMap, CanvasTexture, SRGBColorSpace, RepeatWrapping, type BufferGeometry
} from "three";
import { SQUARES, type Chess, type Square, type PieceSymbol } from "chess.js";
import type { Quality } from "@/lib/budget";

export type Table = ReturnType<typeof make>;

export function make(canvas:HTMLCanvasElement,quality:Quality){
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true});
  const size=quality==="lite"?512:1024;
  renderer.setSize(size,Math.round(size*.86),false);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=PCFShadowMap;
  const scene=new Scene(), camera=new OrthographicCamera(-4.32,4.32,3.7152,-3.7152,.1,50);
  const key=new DirectionalLight(0xffeed5,2.4), fill=new HemisphereLight(0xfff8ef,0xb18b75,1.4);
  key.position.set(-4,9,3);key.castShadow=true;
  key.shadow.mapSize.set(size,size);key.shadow.normalBias=.018;
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6});
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key,fill);
  const grain=document.createElement("canvas");grain.width=grain.height=256;
  const ctx=grain.getContext("2d")!;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,256,256);
  for(let y=0;y<256;y++){
    ctx.strokeStyle="rgba(80,36,12,"+(Math.random()*.15)+")";
    ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(90,y+Math.sin(y/24)*10,140,y-5,256,y);ctx.stroke();
  }
  const map=new CanvasTexture(grain);map.colorSpace=SRGBColorSpace;map.wrapS=RepeatWrapping;
  const material=(color:number,wood=false)=>new MeshStandardMaterial({color,map:wood?map:null,roughness:wood?.55:.29,metalness:wood?.02:.16});
  const oak=material(0x623424,true), maple=material(0xedd1a2,true), white=material(0xffefca), black=material(0x222536), rim=material(0x42241b,true);
  const geos=new Set<BufferGeometry>();
  function mesh(parent:Scene|Group,geo:BufferGeometry,mat:MeshStandardMaterial,x:number,y:number,z:number){
    geos.add(geo);
    const item=new Mesh(geo,mat);item.position.set(x,y,z);item.castShadow=parent!==scene;item.receiveShadow=true;parent.add(item);return item;
  }
  const tile=new BoxGeometry(.996,.07,.996);
  mesh(scene,new BoxGeometry(8.45,.22,8.45),rim,0,-.18,0);
  SQUARES.forEach((_,i)=>mesh(scene,tile,(i+Math.floor(i/8))%2?oak:maple,i%8-3.5,-.035,Math.floor(i/8)-3.5));
  const cache=new Map<string,Group>();
  function model(k:PieceSymbol,side:string){
    const id=k+side;
    if(cache.has(id))return cache.get(id)!.clone();
    const mat=side==="w"?white:black, group=new Group();
    const h={p:.43,b:.68,n:.33,r:.49,q:.74,k:.79}[k];
    const lathe=(points:number[][])=>mesh(group,new LatheGeometry(points.map(([x,y])=>new Vector2(x,y)),24),mat,0,0,0);
    lathe([[0,0],[.31,0],[.34,.05],[.32,.1],[.26,.13],[.28,.17],[.22,.21],[.146,h*.74],[.14,h],[.225,h+.02],[.215,h+.07],[0,h+.08]]);
    const ball=(x:number,y:number,z:number,r:number)=>mesh(group,new SphereGeometry(r,18,12),mat,x,y,z);
    const block=(x:number,y:number,z:number,a:number,b:number,c:number)=>mesh(group,new BoxGeometry(a,b,c),mat,x,y,z);
    if(k==="p")ball(0,h+.21,0,.188);
    if(k==="n"){
      ball(-.04,.58,0,.21).scale.set(.88,1.52,.8);
      block(.085,.78,0,.46,.22,.24).rotation.z=-.38;
      block(-.11,.95,0,.1,.19,.16).rotation.z=.25;
      group.rotation.y=side==="b"?Math.PI:0;
    }
    if(k==="b"){
      ball(0,h+.24,0,.17).scale.y=1.35;
      ball(0,h+.47,0,.055);
    }
    if(k==="k"||k==="q"||k==="r"){
      mesh(group,new CylinderGeometry(.25,.18,.21,24),mat,0,h+.16,0);
      if(k==="k"){block(0,h+.41,0,.09,.34,.09);block(0,h+.46,0,.26,.085,.09);}
      else for(let j=0;j<6;j++){
        const a=j*Math.PI/3,x=.197*Math.sin(a),z=.197*Math.cos(a);
        if(k==="q")ball(x,h+.3,z,.061);else block(x,h+.31,z,.127,.12,.105).rotation.y=a;
      }
      if(k==="q")ball(0,h+.34,0,.09);
    }
    if(k==="p")group.scale.setScalar(.85);
    cache.set(id,group);
    return group.clone();
  }
  let fen="",frame=0,tilt=.86,started=0;
  const figures=new Map<Square,Group>();
  function update(game:Chess,pick:Square|null,hover:Square|null){
    const dark=document.documentElement.dataset.theme!=="light";
    key.color.setHex(dark?0xffcd8b:0xffeed5);fill.color.setHex(dark?0x96afff:0xfff8ef);
    const motion=document.documentElement.classList.contains("motion");
    if(fen!==game.fen()){
      figures.forEach(g=>scene.remove(g));figures.clear();fen=game.fen();started=performance.now();
      SQUARES.forEach((s,i)=>{
        const p=game.get(s);if(!p)return;
        const g=model(p.type,p.color);
        g.position.set(i%8-3.5,0,Math.floor(i/8)-3.5);
        figures.set(s,g);scene.add(g);
      });
    }
    const last=game.history({verbose:true}).at(-1);
    const target=motion&&hover?.885:.86;
    cancelAnimationFrame(frame);
    function draw(){
      const t=motion&&last?Math.min(1,(performance.now()-started)/290):1;
      tilt+=(target-tilt)*.22;
      camera.position.set(0,12*tilt,12*Math.sqrt(1-tilt*tilt));camera.lookAt(0,0,0);
      // Keep projected centres on the accessible DOM grid as the camera tilts.
      camera.top=4.32*tilt;camera.bottom=-camera.top;camera.updateProjectionMatrix();
      figures.forEach((g,s)=>{
        const i=SQUARES.indexOf(s),from=last?.to===s?SQUARES.indexOf(last.from):i;
        const k=(1-t)**2;
        g.position.set(i%8-3.5+(from%8-i%8)*k,(pick===s?.23:hover===s?.09:0)+(i===from?0:.32*Math.sin(Math.PI*t)),
          Math.floor(i/8)-3.5+(Math.floor(from/8)-Math.floor(i/8))*k);
      });
      renderer.render(scene,camera);
      if(t<1||Math.abs(tilt-target)>.001)frame=requestAnimationFrame(draw);
    }
    draw();
  }
  return {update,dispose(){
    cancelAnimationFrame(frame);geos.forEach(g=>g.dispose());map.dispose();key.shadow.dispose();
    [white,black,oak,maple,rim].forEach(m=>m.dispose());renderer.dispose();
  }};
}
