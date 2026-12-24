export function createScene(
  canvas: HTMLCanvasElement,
  still: boolean,
  onChange: (s: { moves: number; solved: boolean }) => void,
): { scramble(): void; solve(): void; dispose(): void };
