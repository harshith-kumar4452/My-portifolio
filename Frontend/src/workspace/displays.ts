import { CanvasTexture, ShaderMaterial, SRGBColorSpace, Vector2, type Texture } from "three";
import { COMMON, type Light } from "./light";

/** What is on his monitors: his own code, from the public repositories of Maarg and AgriChain, and a page of one of his projects. */
const FUSION = `@dataclass(frozen=True, slots=True)
class Movement:
    """One shipment that needs moving, as fusion sees it."""

    shipment_id: int
    code: str
    origin: Hub
    destination: Hub
    weight_kg: float
    volume_m3: float
    deadline_at: datetime
    depart_after: datetime


class FusionRejection:
    """Concrete reasons a merge was refused. Rendered verbatim by E8."""

    CAPACITY = (
        "Combined load {weight:.1f}kg / {volume:.2f}m3 exceeds vehicle "
        "capacity {cap_kg:.1f}kg / {cap_m3:.2f}m3"
    )
    DEADLINE = (
        "Merged arrival {arrival} would miss the deadline {deadline} "
        "for shipment {code}"
    )`;
const CONTRACT = `pragma solidity ^0.8.19;

contract SupplyChain {
    struct Record {
        string hash;
        uint256 timestamp;
        address sender;
    }

    mapping(string => Record) public records;

    function anchorRecord(string memory batchId,
                          string memory hash) public {
        require(bytes(batchId).length > 0,
                "Batch ID cannot be empty");
        records[batchId] = Record({
            hash: hash,
            timestamp: block.timestamp,
            sender: msg.sender
        });
    }
}`;

const WORDS = /("""[^"]*"""|"[^"]*"|\/\/.*|@\w+)|\b(class|def|return|import|from|frozen|slots|True|False|pragma|solidity|contract|struct|mapping|function|public|memory|require)\b|\b(int|str|float|datetime|Hub|string|uint256|address|Record|bytes)\b|\b(\d[\w.]*)\b/g;

function editor(code: string, file: string, w: number, h: number, size: number) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = w; c.height = h;
  g.fillStyle = "#14161a"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#1c1f25"; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 22, w, 22);
  g.fillStyle = "#14161a"; g.fillRect(52, 0, 190, 34); g.fillStyle = "#c5f467"; g.fillRect(52, 0, 190, 2.5);
  g.font = "500 15px system-ui, sans-serif"; g.textBaseline = "middle"; g.fillStyle = "#e8e6e0"; g.fillText(file, 68, 18);
  g.fillStyle = "#1c1f25"; g.fillRect(0, 34, 40, h - 56);
  [64, 104, 144, 184].forEach((y, i) => { g.fillStyle = i ? "#4c525e" : "#d5d8de"; g.beginPath(); g.roundRect(12, y, 16, 16, 4); g.fill(); });
  g.font = `500 ${size}px "Cascadia Code", Consolas, ui-monospace, Menlo, monospace`;
  const step = g.measureText("m").width, high = size * 1.52;
  code.split("\n").forEach((line, i) => {
    const y = 58 + i * high, x = 96;
    if (y > h - 30) return;
    g.fillStyle = "#4a505b"; g.textAlign = "right"; g.fillText(String(i + 1), 82, y); g.textAlign = "left";
    g.fillStyle = "#d6d9df"; let from = 0;
    const put = (text: string, at: number, colour: string) => { g.fillStyle = colour; g.fillText(text, x + at * step, y); };
    for (const m of line.matchAll(WORDS)) {
      put(line.slice(from, m.index), from, "#d6d9df");
      put(m[0], m.index, m[1] ? "#b9d98a" : m[2] ? "#e59a6d" : m[3] ? "#7fb6d9" : "#e3c274");
      from = m.index + m[0].length;
    }
    put(line.slice(from), from, "#d6d9df");
  });
  return c;
}

/** A picture from one of his projects, in a browser window. It comes from the list of projects on the page. */
function browser(w: number, h: number, ready: (c: HTMLCanvasElement) => void) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = w; c.height = h;
  g.fillStyle = "#1c1f25"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#2a2e36"; g.beginPath(); g.roundRect(120, 9, w - 240, 22, 11); g.fill();
  ["#e0685a", "#e3b34c", "#6bbf62"].forEach((colour, i) => { g.fillStyle = colour; g.beginPath(); g.arc(22 + i * 20, 20, 6, 0, 7); g.fill(); });
  const imgs = [...document.querySelectorAll<HTMLImageElement>(".show-rail img")], from = imgs[0]?.srcset.split(",").map((s) => s.trim().split(" ")).find(([, wide]) => parseInt(wide) >= 750)?.[0] ?? imgs[0]?.src;
  if (from) {
    const img = new Image();
    img.src = from;
    void img.decode().then(() => { const high = (w * img.naturalHeight) / img.naturalWidth; g.drawImage(img, 0, 40, w, high); ready(c); }).catch(() => {});
  }
  return c;
}

const FRAGMENT = /* glsl */ `
varying vec3 vWorld, vNormal; varying vec2 vUv, vLight; varying vec4 vTint;
uniform sampler2D tPicture; uniform float uTime, uPower; uniform vec2 uCaret;
${COMMON}
void main() {
  vec3 n = normalize(vNormal), v = normalize(cameraPosition - vWorld);
  vec3 c = texture2D(tPicture, vUv, -0.45).rgb * uPower;
  // A blinking caret where he is writing.
  vec2 q = (vUv - uCaret) * vec2(160.0, 34.0);
  if (uCaret.x > 0.0 && abs(q.x) < 0.5 && abs(q.y) < 0.5 && fract(uTime * 0.9) < 0.55) c = vec3(0.77, 0.95, 0.4) * uPower;
  vec2 g = gloss(0.22, clamp(dot(n, v), 0.02, 1.0));
  c += mirrored(vWorld, reflect(-v, n), 0.22) * (0.04 * g.x + g.y) * 0.7;
  show(c, 1.0);
}`;
const VERTEX = "varying vec3 vWorld, vNormal; varying vec2 vUv, vLight; varying vec4 vTint; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormal = mat3(modelMatrix) * normal; vUv = uv; vLight = vec2(0.0); vTint = vec4(1.0); gl_Position = projectionMatrix * viewMatrix * w; }";

export class Displays {
  readonly paint: Record<string, ShaderMaterial> = {};
  private time = { value: 0 };
  private pictures: Texture[] = [];

  constructor(light: Light, lite: boolean) {
    const texture = (c: HTMLCanvasElement) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; this.pictures.push(t); return t; };
    const k = lite ? 0.75 : 1, w = 1280 * k, h = 720 * k;
    const page = texture(browser(w, h, () => { page.needsUpdate = true; }));
    const all: Record<string, [Texture, number]> = {
      screen_left: [texture(editor(FUSION, "fusion.py", w, h, 18 * k)), 0.62], screen_right: [page, 0.3], screen_laptop: [texture(editor(CONTRACT, "SupplyChain.sol", 960 * k, 612 * k, 16 * k)), 0.5],
    };
    for (const [name, [t, power]] of Object.entries(all)) {
      this.paint[name] = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...light.u, tPicture: { value: t }, uTime: this.time, uPower: { value: power }, uCaret: { value: new Vector2(name === "screen_left" ? 0.47 : -1, 0.137) } } });
    }
  }
  update(dt: number) { this.time.value += dt; }
  dispose() { this.pictures.forEach((t) => t.dispose()); Object.values(this.paint).forEach((m) => m.dispose()); }
}
