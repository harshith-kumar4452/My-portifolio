import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, Vector3, type Scene,
} from "three";
import type { Light } from "./light";
import { bay } from "./plan";

type Man = { type: string; color: string } | null;
export type Position = Man[];

/** Props share the room's light probes. The six enamel drawer fronts use
 * the same brand marks as the accessible shelf beside the room. */
export function furnishCorner(world: Scene, light: Light) {
  const lounge = new Group(), library = new Group(), book = new Group(), board = new Group();
  const box = new BoxGeometry(), disc = new CylinderGeometry(1,1,1,40);
  const air = Array.from({length:27},()=>new Vector3());
  const finish = (hex:string, rough=.52) => light.moving({tint:new Color(hex),rough,air});
  const walnut=finish("#855334"), brass=finish("#dda760",.28), linen=finish("#ffefc0"), cloth=finish("#395665",.9);
  const face = new PlaneGeometry();
  const inlays: MeshBasicMaterial[] = [];
  function slab(parent:Group, paint:typeof walnut, x:number,y:number,z:number,w:number,h:number,d:number,round=false){
    const mesh=new Mesh(round?disc:box,paint);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
    return mesh;
  }
  // A pedestal table just beyond the edge of the window chair.
  lounge.position.set(-2.47,0,-.18);
  lounge.rotation.y=112*Math.PI/180;
  slab(lounge,walnut,0,.59,0,.405,.056,.405,true);
  slab(lounge,brass,0,.57,0,.409,.009,.409,true);
  slab(lounge,walnut,0,.29,0,.051,.55,.051,true);
  slab(lounge,brass,0,.046,0,.067,.054,.067,true);
  slab(lounge,walnut,0,.018,0,.235,.036,.235,true);
  for(const side of [-1,1]){
    const page=new Group();
    page.position.set(0,.632,0);page.rotation.z=side*.13;book.add(page);
    slab(page,cloth,.116*side,0,0,.232,.012,.32);
    slab(page,linen,.114*side,.019,0,.22,.032,.304);
    for(let i=0;i<8;i++)slab(page,walnut,.107*side,.0355,-.11+i*.028,i%4===3?.103:.158,.001,.003);
  }
  lounge.add(book,board);
  board.visible=false;
  slab(board,walnut,0,.635,0,.53,.034,.53);
  const checkers=new InstancedMesh(box,linen,32);
  const matrix=new Matrix4();
  for(let i=0;i<32;i++){
    const row=Math.floor(i/4),col=2*(i%4)+row%2;
    checkers.setMatrixAt(i,matrix.makeScale(.061,.003,.061).setPosition((col-3.5)*.061,.653,(row-3.5)*.061));
  }
  board.add(checkers);
  const pieces=[linen,finish("#25202c")].map(mat=>{
    const men=new InstancedMesh(disc,mat,48);
    men.count=0;men.frustumCulled=false;board.add(men);return men;
  });
  function game(squares:Position){
    pieces.forEach(p=>p.count=0);
    squares.forEach((man,i)=>{
      if(!man)return;
      const men=pieces[man.color==="w"?0:1], x=(i%8-3.5)*.061,z=(3.5-Math.floor(i/8))*.061;
      const h=man.type==="p"?.032:"kq".includes(man.type)?.069:.047;
      for(const [radius,height,y] of [[.021,.011,.66],[.011,h,.666+h/2],[.016,.016,.666+h]]){
        men.setMatrixAt(men.count++,matrix.makeScale(radius,height,radius).setPosition(x,y,z));
      }
    });
    pieces.forEach(p=>p.instanceMatrix.needsUpdate=true);
  }
  const drawerAir=Array.from({length:27},()=>new Vector3());
  const oak=light.moving({tint:new Color("#ae7748"),rough:.38,air:drawerAir});
  const drawers:Group[]=[];
  const sphere = new SphereGeometry(1, 32, 20);
  const marks: CanvasTexture[] = [];
  const lining = light.moving({tint:new Color("#21333c"),rough:.82,air:drawerAir});
  const trim = light.moving({tint:new Color("#dca665"),rough:.28,air:drawerAir});
  document.querySelectorAll<HTMLElement>(".shelf-group").forEach((section,i)=>{
    if(i>=6)return;
    const drawer=new Group(),[x,y,z]=bay(i);
    drawer.position.set(x,y-.183,z+.165);
    drawers.push(drawer);library.add(drawer);
    // A lined tray with a raised back and two side cheeks, one per shelf bay.
    slab(drawer,oak,0,-.05,0,1.045,.23,.18);
    slab(drawer,lining,0,.20,-.096,1.036,.45,.024);
    for (const side of [-1,1]) slab(drawer,oak,side*.504,.18,.02,.036,.4,.25);
    slab(drawer,trim,0,.069,.085,1.04,.014,.028);
    const label=document.createElement("canvas");label.width=640;label.height=88;
    const c=label.getContext("2d")!;
    c.fillStyle="#24262b";c.fillRect(0,0,640,88);
    c.strokeStyle="#a68c5a";c.lineWidth=3;c.strokeRect(5,5,630,78);
    c.fillStyle="#ffedcf";c.font="bold 45px sans-serif";c.textBaseline="middle";c.textAlign="center";
    c.fillText(section.querySelector("h3")!.innerText,320,44,580);
    const logos=section.querySelectorAll<SVGElement>(".orb svg[data-brand]");
    const radius=Math.min(.128,.46/logos.length);
    logos.forEach((svg,j)=>{
      const path=svg.querySelector("path")?.getAttribute("d");
      if(!path)return;
      const skin=document.createElement("canvas");skin.width=512;skin.height=256;
      const pen=skin.getContext("2d")!, brand=svg.dataset.brand!;
      pen.fillStyle=["#61DAFB","#F7DF1E","#FFCA28","#3ECF8E"].includes(brand)?"#263849":"#fffaf1";
      pen.fillRect(0,0,512,256);
      // The front meridian of SphereGeometry sits at u=.25, v=.5.
      pen.translate(128,128);pen.scale(4.2,4.2);pen.translate(-12,-12);
      pen.fillStyle=brand;pen.fill(new Path2D(path));
      const colour=new CanvasTexture(skin);colour.colorSpace=SRGBColorSpace;colour.anisotropy=4;marks.push(colour);
      const globe=new Mesh(sphere,light.moving({colour,rough:.36,tint:new Color().setScalar(1.65),air:drawerAir}));
      globe.scale.setScalar(radius);
      globe.position.set((j-(logos.length-1)/2)*radius*2.1,.072+radius,.074);
      drawer.add(globe);
    });
    const map=new CanvasTexture(label);map.colorSpace=SRGBColorSpace;map.anisotropy=8;
    const enamel=new MeshBasicMaterial({map,toneMapped:false});
    // Keep strokes legible between mip levels while retaining filtering during camera moves.
    enamel.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>", "diffuseColor *= texture2D(map, vMapUv, -0.65);",
      );
    };
    inlays.push(enamel);
    const plate=new Mesh(face,enamel);plate.scale.set(1,.1375,1);plate.position.set(0,-.04,.091);drawer.add(plate);
  });
  world.add(lounge,library);
  return {
    focus:new Vector3(-2.47,.69,-.18),
    game,
    reading(color:string|null){
      book.visible=color!==null;board.visible=!book.visible;
      if(color)cloth.uniforms.uTint.value.set(color);
    },
    draw(night:number,active:number,atWindow:boolean,atShelf:boolean){
      lounge.visible=atWindow;
      if(atWindow){
        light.around(-2.47,-.18,air);
        light.feet(2,-2.47,-.18,.37,.65);
      }else light.feet(2,0,0,1,0);
      light.around(.62,-2.72,drawerAir);
      drawers.forEach((d,i)=>{
        const selected = atShelf && active === i;
        d.position.z = bay(i)[2] + (selected ? .25 : .165);
        inlays[i].color.setScalar(selected ? 1 : .85 - night * .18);
      });
    },
    dispose(){
      sphere.dispose();marks.forEach(mark=>mark.dispose());
      box.dispose();disc.dispose();face.dispose();checkers.dispose();
      pieces.forEach(p=>p.dispose());
      inlays.forEach(m=>{m.map?.dispose();m.dispose();});
      world.remove(lounge,library);
    }
  };
}
