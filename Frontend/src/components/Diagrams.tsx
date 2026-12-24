/** Maarg's pipeline, drawn from the engines that exist in its repository. */
const NODES = [
  { x: 80, y: 150, k: "E1", t: "Predict", s: "Misplacement risk" },
  { x: 260, y: 65, k: "E4", t: "Price", s: "₹ per hour of delay" },
  { x: 260, y: 225, k: "E5", t: "Bid", s: "Reverse auction" },
  { x: 440, y: 150, k: "E6", t: "Route", s: "Piggy router, fusion" },
  { x: 620, y: 65, k: "E7", t: "Remember", s: "Graph memory" },
  { x: 620, y: 225, k: "E8", t: "Explain", s: "Counterfactuals" },
];
const EDGES = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5]];

// Which step of the story each node belongs to: predict, price, plan (bid and route), remember, explain.
const STEP = [0, 1, 2, 2, 3, 4];

export function MaargGraph() {
  return (
    <svg className="graph" viewBox="0 0 700 300" role="img" aria-label="Maarg's decision flow: predict, then price and bid, then route, then remember and explain.">
      {EDGES.map(([a, b]) => {
        const [p, q] = [NODES[a], NODES[b]];
        const mid = (p.x + q.x) / 2;
        return <path key={`${a}-${b}`} data-to={STEP[b]} d={`M${p.x} ${p.y} C${mid} ${p.y} ${mid} ${q.y} ${q.x} ${q.y}`} />;
      })}
      {NODES.map((n, i) => (
        <g key={n.k} data-node={STEP[i]} transform={`translate(${n.x} ${n.y})`}>
          <circle r="23" />
          <text className="key" y="5">{n.k}</text>
          <text className="title" y="44">{n.t}</text>
          <text className="sub" y="61">{n.s}</text>
        </g>
      ))}
    </svg>
  );
}

export function Flow({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="flow">
      {steps.map(({ title, text }, i) => (
        <li key={title}>
          <span>{String(i + 1).padStart(2, "0")}</span>
          <strong>{title}</strong>
          <p>{text}</p>
        </li>
      ))}
    </ol>
  );
}
