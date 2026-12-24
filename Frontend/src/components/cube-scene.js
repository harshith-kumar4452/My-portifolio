// A playable Rubik's cube. Drag a face to turn a layer, drag around it to rotate the view.
import { shadersReady } from '@/lib/shaders-ready';
import * as THREE from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const SWAY = 14; // seconds
const AXES = ['x', 'y', 'z'];
const FACES = [
  [[1, 0, 0], '#e5484d'], [[-1, 0, 0], '#ff8a3d'], [[0, 1, 0], '#f2f3f5'],
  [[0, -1, 0], '#ffd23f'], [[0, 0, 1], '#2f66ff'], [[0, 0, -1], '#22b573'],
];
// Key: [axis, layer, direction] for a clockwise turn of that face.
const KEYS = { r: ['x', 1, -1], l: ['x', -1, 1], u: ['y', 1, -1], d: ['y', -1, 1], f: ['z', 1, -1], b: ['z', -1, 1] };

function stickerGeometry() {
  const s = 0.41, r = 0.11;
  const shape = new THREE.Shape()
    .moveTo(-s + r, -s).lineTo(s - r, -s).quadraticCurveTo(s, -s, s, -s + r)
    .lineTo(s, s - r).quadraticCurveTo(s, s, s - r, s)
    .lineTo(-s + r, s).quadraticCurveTo(-s, s, -s, s - r)
    .lineTo(-s, -s + r).quadraticCurveTo(-s, -s, -s + r, -s);
  return new THREE.ShapeGeometry(shape, 8);
}

export function createScene(canvas, still, onChange) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);

  // Plain lights, not an environment map: its shaders block the page for over a second while they compile.
  scene.add(new THREE.HemisphereLight('#ffffff', '#6d6a63', 2.1));
  const key = new THREE.DirectionalLight('#fff4e2', 2.4);
  key.position.set(3, 5, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#ffffff', 2);
  fill.position.set(-6, 1, 5);
  scene.add(fill);
  const rim = new THREE.DirectionalLight('#5b86ff', 3);
  rim.position.set(-5, 2, -3);
  scene.add(rim);

  const view = new THREE.Group();
  scene.add(view);

  const body = new THREE.MeshStandardMaterial({ color: '#101218', roughness: 0.3 });
  const bodyGeometry = new RoundedBoxGeometry(0.97, 0.97, 0.97, 3, 0.09);
  const sticker = stickerGeometry();
  const paints = FACES.map(([, color]) => new THREE.MeshStandardMaterial({ color, roughness: 0.34 }));
  const front = new THREE.Vector3(0, 0, 1);

  const cubies = [];
  const stickers = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const cubie = new THREE.Group();
    cubie.userData.at = new THREE.Vector3(x, y, z);
    cubie.add(new THREE.Mesh(bodyGeometry, body));
    FACES.forEach(([n], face) => {
      const normal = new THREE.Vector3(...n);
      if (cubie.userData.at.dot(normal) !== 1) return;
      const mesh = new THREE.Mesh(sticker, paints[face]);
      mesh.position.copy(normal).multiplyScalar(0.487);
      mesh.quaternion.setFromUnitVectors(front, normal);
      cubie.add(mesh);
      stickers.push({ cubie, normal, face });
    });
    view.add(cubie);
    cubies.push(cubie);
  }

  const queue = [];
  const history = []; // turns that Solve undoes
  let turn = null;
  let moves = 0;
  let playing = false; // true once the visitor's cube is scrambled

  const isSolved = () => {
    const seen = new Map();
    return stickers.every(({ cubie, normal, face }) => {
      const key = normal.clone().applyQuaternion(cubie.quaternion).round().toArray().join();
      if (!seen.has(key)) seen.set(key, face);
      return seen.get(key) === face;
    });
  };
  const record = (m) => {
    const last = history[history.length - 1];
    if (last && last.axis === m.axis && last.layer === m.layer && last.dir === -m.dir) history.pop();
    else history.push(m);
  };
  const push = (axis, layer, dir, duration = 0.22, kind = 'user') => queue.push({ axis, layer, dir, duration, kind });
  const busy = () => turn !== null || queue.length > 0;

  const step = (dt) => {
    if (!turn) {
      const next = queue.shift();
      if (!next) return;
      const vector = new THREE.Vector3();
      vector[next.axis] = 1;
      const parts = cubies
        .filter((c) => Math.round(c.userData.at[next.axis]) === next.layer)
        .map((c) => ({ c, at: c.userData.at.clone(), q: c.quaternion.clone() }));
      turn = { ...next, vector, parts, p: 0 };
    }
    turn.p = Math.min(1, turn.p + (still ? 1 : dt / turn.duration));
    const eased = turn.p * turn.p * (3 - 2 * turn.p);
    const q = new THREE.Quaternion().setFromAxisAngle(turn.vector, turn.dir * eased * Math.PI / 2);
    turn.parts.forEach((part) => {
      part.c.userData.at.copy(part.at).applyQuaternion(q);
      part.c.quaternion.multiplyQuaternions(q, part.q);
    });
    if (turn.p < 1) return;
    turn.parts.forEach(({ c }) => { c.userData.at.round(); c.quaternion.normalize(); });
    const done = turn;
    turn = null;
    if (done.kind === 'intro' || done.kind === 'solve') return;
    record(done);
    if (done.kind === 'scramble') { playing = true; return; }
    moves += 1;
    const solved = isSolved();
    onChange({ moves, solved: solved && playing });
    if (solved && playing) {
      playing = false;
      history.length = 0;
      if (!still) gsap.to(orbit, { yaw: orbit.yaw + Math.PI * 2, duration: 1.6, ease: 'power3.inOut' });
    }
  };

  const randomTurns = (count) => {
    let previous = '';
    return Array.from({ length: count }, () => {
      const options = AXES.filter((a) => a !== previous);
      previous = options[Math.floor(Math.random() * options.length)];
      return [previous, Math.random() < 0.5 ? -1 : 1, Math.random() < 0.5 ? -1 : 1];
    });
  };

  // Intro: the pieces fly together, mix, and solve themselves.
  const orbit = { yaw: -0.72, pitch: 0.5 };
  const intro = { spread: still ? 0 : 1.6 };
  if (!still) {
    gsap.to(intro, { spread: 0, duration: 1.6, ease: 'expo.out' });
    const mix = randomTurns(5);
    mix.forEach(([a, l, d]) => push(a, l, d, 0.2, 'intro'));
    mix.reverse().forEach(([a, l, d]) => push(a, l, -d, 0.2, 'intro'));
  }

  // Pointer: a drag that starts on the cube turns a layer; anywhere else rotates the view.
  const raycaster = new THREE.Raycaster();
  let drag = null;
  let touched = still;
  let drift = 0;
  // The idle sway stops where it is when the visitor takes over, so the cube never jumps.
  const takeOver = () => {
    if (touched) return;
    touched = true;
    orbit.yaw += drift;
    drift = 0;
  };
  const hitAt = (x, y) => {
    const box = canvas.getBoundingClientRect();
    const point = new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, -((y - box.top) / box.height) * 2 + 1);
    raycaster.setFromCamera(point, camera);
    return raycaster.intersectObjects(cubies, true)[0];
  };
  const toScreen = (local) => {
    const v = view.localToWorld(local.clone()).project(camera);
    return new THREE.Vector2(v.x * canvas.clientWidth / 2, -v.y * canvas.clientHeight / 2);
  };
  canvas.addEventListener('pointerdown', (e) => {
    takeOver();
    canvas.setPointerCapture(e.pointerId);
    const hit = hitAt(e.clientX, e.clientY);
    drag = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY };
    if (!hit) return;
    let cubie = hit.object;
    while (cubie.parent !== view) cubie = cubie.parent;
    const n = hit.face.normal.clone()
      .applyQuaternion(hit.object.getWorldQuaternion(new THREE.Quaternion()))
      .applyQuaternion(view.quaternion.clone().invert());
    const main = AXES.reduce((a, b) => (Math.abs(n[b]) > Math.abs(n[a]) ? b : a));
    const normal = new THREE.Vector3();
    normal[main] = Math.sign(n[main]);
    drag.face = { cubie, normal, point: view.worldToLocal(hit.point.clone()) };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      canvas.style.cursor = hitAt(e.clientX, e.clientY) ? 'pointer' : 'grab';
      return;
    }
    if (!drag.face) {
      orbit.yaw += (e.clientX - drag.lastX) * 0.009;
      orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + (e.clientY - drag.lastY) * 0.007, -1.2, 1.2);
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      return;
    }
    const swipe = new THREE.Vector2(e.clientX - drag.x, e.clientY - drag.y);
    if (swipe.length() < 14 || busy()) return;
    const { cubie, normal, point } = drag.face;
    let best = null;
    AXES.filter((a) => normal[a] === 0).forEach((a) => {
      const tangent = new THREE.Vector3();
      tangent[a] = 1;
      const along = toScreen(point.clone().add(tangent)).sub(toScreen(point));
      const score = swipe.dot(along.normalize());
      if (!best || Math.abs(score) > Math.abs(best.score)) best = { tangent, score };
    });
    const axisVector = normal.clone().cross(best.tangent).multiplyScalar(Math.sign(best.score));
    const axis = AXES.find((a) => Math.abs(axisVector[a]) > 0.5);
    push(axis, Math.round(cubie.userData.at[axis]), Math.sign(axisVector[axis]));
    drag = null;
  });
  const release = () => { drag = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  // On phones, stop the page scrolling only when the finger starts on the cube itself.
  canvas.addEventListener('touchstart', (e) => {
    if (hitAt(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault();
  }, { passive: false });

  const onKey = (e) => {
    const move = KEYS[e.key.toLowerCase()];
    if (!move || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea') || busy()) return;
    takeOver();
    push(move[0], move[1], e.shiftKey ? -move[2] : move[2]);
  };
  addEventListener('keydown', onKey);

  let dirty = true;
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 0, Math.max(10.9, 10.6 / camera.aspect));
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const sizer = new ResizeObserver(resize);
  sizer.observe(canvas);
  resize();

  const timer = new THREE.Timer();
  const loop = (now) => {
    timer.update(now);
    // One slow sway invites a touch, then the cube rests. Nothing is drawn while nothing moves.
    const swaying = !touched && timer.getElapsed() < SWAY;
    const moving = dirty || swaying || busy() || drag || gsap.isTweening(orbit) || gsap.isTweening(intro);
    if (!moving) return;
    dirty = false;
    step(Math.min(timer.getDelta(), 0.05));
    if (!touched) drift = swaying ? Math.sin((timer.getElapsed() / SWAY) * Math.PI * 2) * 0.22 : 0;
    view.rotation.set(orbit.pitch, orbit.yaw + drift, 0);
    cubies.forEach((c) => c.position.copy(c.userData.at).multiplyScalar(1 + intro.spread));
    renderer.render(scene, camera);
  };
  // Draw only while the cube is on screen.
  const watcher = new IntersectionObserver(([e]) => {
    dirty = true;
    renderer.setAnimationLoop(e.isIntersecting ? loop : null);
  });
  let disposed = false;
  // Compile off the main thread where the browser can, then start.
  shadersReady(renderer, scene, camera).then(() => {
    if (!disposed) watcher.observe(canvas);
  });

  return {
    dispose() {
      disposed = true;
      removeEventListener('keydown', onKey);
      watcher.disconnect();
      sizer.disconnect();
      renderer.setAnimationLoop(null);
      renderer.dispose();
    },
    scramble() {
      // The intro ends solved, so a scramble can queue behind it. Any other turn in progress must finish first.
      if ([turn, ...queue].some((m) => m && m.kind !== 'intro')) return;
      takeOver();
      moves = 0;
      onChange({ moves, solved: false });
      randomTurns(20).forEach(([a, l, d]) => push(a, l, d, 0.09, 'scramble'));
    },
    solve() {
      if (busy()) return;
      takeOver();
      playing = false;
      moves = 0;
      onChange({ moves, solved: false });
      history.splice(0).reverse().forEach((m) => push(m.axis, m.layer, -m.dir, 0.11, 'solve'));
    },
  };
}
