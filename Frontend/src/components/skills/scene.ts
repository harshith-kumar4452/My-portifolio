import { DirectionalLight, HemisphereLight, InstancedMesh, NeutralToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { whenStill } from "@/lib/scroll";
import { shadersReady } from "@/lib/shaders-ready";
import { Kit, picturesReady, type BallLook } from "./kit";
import { FOV, Pit, PX, type Slot } from "./pit";

const FINEST = 1.75; // more pixels than this cost a lot and show little

/** Skills as balls: draws them, and lets a visitor point at one, drag it, throw it or call a group into line. */
export class BallScene {
  private readonly gl = new WebGLRenderer({ alpha: true, antialias: true });
  private readonly world = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 80);
  private readonly mesh: InstancedMesh;
  private readonly label = document.createElement("span");
  private readonly end = new AbortController();
  private readonly watchers: { disconnect(): void }[];
  private lined: string[] = [];
  private chosen: string | null = null;
  private hover: string | null = null;
  private ready = false;
  private seen = false;
  private dropped = false;
  private frame = 0;
  private last = 0;
  private pace = 1 / 60;

  /**
   * `stage` is the element the balls live in. Its [data-slot] children say where each one lines up.
   * The slow parts are done one at a time, each at a moment when the page is not moving.
   */
  static async open(stage: HTMLElement, balls: BallLook[], onPick: (id: string) => void) {
    await whenStill();
    const pit = new Pit(balls.map((b) => b.id), { w: stage.clientWidth, h: stage.clientHeight });
    await picturesReady(stage);
    await whenStill();
    const kit = new Kit(balls, stage);
    await whenStill();
    const made = new BallScene(stage, balls, onPick, pit, kit);
    await made.prepare();
    return made;
  }

  private constructor(private stage: HTMLElement, private balls: BallLook[], private onPick: (id: string) => void, private readonly pit: Pit, private readonly kit: Kit) {
    this.mesh = new InstancedMesh(this.kit.shape, this.kit.paint, balls.length);
    this.mesh.frustumCulled = false;
    const sun = new DirectionalLight("#fff4e2", 2.7), rim = new DirectionalLight("#5b86ff", 2.2);
    sun.position.set(4, 9, 8);
    rim.position.set(-6, 2, -3);
    this.world.add(this.mesh, sun, rim, new HemisphereLight("#ffffff", "#77736b", 2.5));

    const { gl, label, end } = this;
    gl.toneMapping = NeutralToneMapping;
    gl.setPixelRatio(Math.min(devicePixelRatio, FINEST));
    gl.domElement.className = "skill-canvas";
    label.className = "skill-name";
    label.hidden = true;
    [gl.domElement, label].forEach((el) => el.setAttribute("aria-hidden", "true"));
    stage.append(gl.domElement, label);
    gl.domElement.addEventListener("webglcontextrestored", this.wake, { signal: end.signal });

    const size = new ResizeObserver(this.fit);
    const view = new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      this.dropped ||= e.intersectionRatio > 0.35;
      this.wake();
    }, { threshold: [0, 0.35] });
    size.observe(stage);
    view.observe(stage);
    this.watchers = [size, view];
    this.fit();
    this.listen();
  }

  private async prepare() {
    this.kit.pose(this.mesh, this.pit, () => 1, 0);
    await shadersReady(this.gl, this.world, this.camera);
    if (this.kit.paint.map) this.gl.initTexture(this.kit.paint.map);
    await whenStill();
    this.ready = true;
    this.wake();
  }

  show(lined: string[], chosen: string | null) {
    this.lined = lined;
    this.chosen = chosen;
    this.line();
    document.fonts.ready.then(this.line);
  }

  close() {
    this.end.abort();
    this.watchers.forEach((w) => w.disconnect());
    cancelAnimationFrame(this.frame);
    ["data-hover", "data-held"].forEach((a) => this.stage.toggleAttribute(a, false));
    this.gl.domElement.remove();
    this.label.remove();
    this.mesh.dispose();
    this.kit.dispose();
    this.pit.close();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }

  private fit = () => {
    const { clientWidth: w, clientHeight: h } = this.stage;
    if (!w || this.end.signal.aborted) return;
    if (this.pit.space.w !== w || this.pit.space.h !== h) this.pit.resize({ w, h });
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.position.z = this.pit.space.eye;
    this.camera.updateProjectionMatrix();
    this.line();
    if (this.ready) this.paint(0); // a canvas goes blank when its size changes
  };

  /** Where each lined-up ball belongs is read from the page, so the names and the balls always agree. */
  private line = () => {
    if (this.end.signal.aborted) return;
    const box = this.stage.getBoundingClientRect(), slots = new Map<string, Slot>();
    for (const id of this.lined) {
      const slot = this.stage.querySelector(`[data-slot="${id}"]`)?.getBoundingClientRect();
      if (slot?.width) slots.set(id, { x: slot.left + slot.width / 2 - box.left, y: slot.top + slot.height / 2 - box.top });
    }
    this.pit.call(slots);
    this.wake();
  };

  /** Drawing goes on only while something moves and someone can see it. */
  private wake = () => {
    if (!this.frame && this.ready && this.seen && this.dropped) this.frame = requestAnimationFrame(this.draw);
  };

  private draw = (now: number) => {
    const dt = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.frame = 0;
    this.last = now;
    this.pit.advance(dt);
    const growing = this.paint(dt);
    this.name();
    if (growing || !this.pit.resting) this.wake();
    if (!this.frame) this.last = 0;

    // A computer that cannot keep up gets fewer pixels.
    this.pace += (Math.min(dt, 0.1) - this.pace) * 0.04;
    if (this.pace > 1 / 38 && this.gl.getPixelRatio() > 1) {
      this.pace = 1 / 60;
      this.gl.setPixelRatio(1);
    }
  };

  private paint(dt: number) {
    const growing = this.kit.pose(this.mesh, this.pit, this.sizeOf, dt);
    this.gl.render(this.world, this.camera);
    return growing;
  }

  private sizeOf = (id: string) => (id === this.chosen && this.lined.includes(id) ? 1.22 : id === this.hover ? 1.07 : 1);

  /** The name of the ball under the pointer. Lined-up balls already have theirs written below them. */
  private name() {
    const { hover, label, pit } = this;
    const ball = hover && !this.lined.includes(hover) ? pit.balls.find((b) => b.id === hover) : undefined;
    label.hidden = !ball;
    if (!ball) return;
    const at = pit.seen(ball), text = this.balls.find((b) => b.id === hover)!.name;
    if (label.textContent !== text) label.textContent = text;
    label.style.transform = `translate(${at.x}px, ${at.y - pit.space.r * PX - 8}px) translate(-50%, -100%)`;
  }

  /** Pointer events are taken from the stage, because names and details lie on top of the canvas. */
  private listen() {
    const { stage, pit } = this, { signal } = this.end;
    let grip: { id: string; x: number; y: number; dragging: boolean; onControl: boolean } | null = null;
    const where = (e: PointerEvent): Slot => {
      const box = stage.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const point = (id: string | null) => {
      if (id === this.hover) return;
      this.hover = id;
      stage.toggleAttribute("data-hover", !!id);
      this.wake();
    };

    stage.addEventListener("pointermove", (e) => {
      if (!grip && e.pointerType !== "touch") point(pit.pick(where(e))?.id ?? null);
    }, { signal });
    stage.addEventListener("pointerleave", () => { if (!grip) point(null); }, { signal });
    stage.addEventListener("pointerdown", (e) => {
      const ball = e.button === 0 && this.ready && pit.pick(where(e));
      const onControl = e.target instanceof Element && !!e.target.closest("button, a, input");
      if (ball) grip = { id: ball.id, x: e.clientX, y: e.clientY, dragging: false, onControl };
    }, { signal });
    addEventListener("pointermove", (e) => {
      if (!grip || (!grip.dragging && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 6)) return;
      const { id } = grip;
      grip.dragging = true;
      stage.toggleAttribute("data-held", true);
      pit.hold(pit.balls.find((b) => b.id === id)!, where(e));
      this.wake();
    }, { signal });
    const up = (e: PointerEvent) => {
      if (!grip) return;
      const { id, dragging, onControl } = grip;
      grip = null;
      pit.letGo();
      stage.toggleAttribute("data-held", false);
      this.wake();
      if (!dragging && !onControl && e.type === "pointerup") this.onPick(id);
    };
    addEventListener("pointerup", up, { signal });
    addEventListener("pointercancel", up, { signal });
  }
}
