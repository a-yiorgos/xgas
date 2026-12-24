// Draws the chamber. Port of labExpose() and the drawing half of oneTimestep().
import { positionAt, SCALE, type Simulation } from "./sim.ts";

const MOLECULE_SIZE = 4;

export interface RenderOptions {
  motion: "smooth" | "original";
  foreground: string;
}

/**
 * Draw one frame. `fraction` is how far to go through the last timestep, 0..1.
 * The background is left transparent, so CSS supplies its colour.
 */
export function draw(
  ctx: CanvasRenderingContext2D,
  sim: Simulation,
  { motion, foreground }: RenderOptions,
  fraction: number,
  pixelRatio: number,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.fillStyle = foreground;

  for (const box of sim.chamber) {
    for (const { end } of box.walls.slice(1)) {
      const [a, b] = end;
      ctx.fillRect(a.x * SCALE, a.y * SCALE, (b.x - a.x) * SCALE + 1, (b.y - a.y) * SCALE + 1);
    }
  }

  if (motion === "original") {
    // Whole-mm positions, one jump per timestep. As with the original's GXxor,
    // an even number of overlapping molecules cancels out.
    ctx.globalCompositeOperation = "xor";
    for (const { pos } of sim.molecules) {
      ctx.fillRect(
        Math.trunc(pos.x) * SCALE, Math.trunc(pos.y) * SCALE, MOLECULE_SIZE, MOLECULE_SIZE,
      );
    }
  } else {
    for (const mol of sim.molecules) {
      const { x, y } = positionAt(mol, fraction);
      ctx.fillRect(x * SCALE, y * SCALE, MOLECULE_SIZE, MOLECULE_SIZE);
    }
  }
}
