import Phaser from 'phaser';

export function hexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function paintGrid(
  image: ImageData,
  grid: readonly string[],
  originX: number,
  originY: number,
  palette: Record<string, string | null>,
  alpha = 255,
): void {
  const stride = image.width;
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y] ?? '';
    for (let x = 0; x < row.length; x += 1) {
      const hex = palette[row[x] ?? '.'];
      if (!hex) continue;
      const [r, g, b] = hexRgb(hex);
      const i = ((originY + y) * stride + (originX + x)) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = alpha;
    }
  }
}

export function canvasFromImage(image: ImageData): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function installCanvas(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) return;
  scene.textures.addCanvas(key, canvas);
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function installSheet(
  scene: Phaser.Scene,
  key: string,
  frames: readonly (readonly string[])[],
  palette: Record<string, string | null>,
  alpha = 255,
): void {
  if (scene.textures.exists(key) || frames.length === 0) return;
  const frameH = frames[0]?.length ?? 0;
  const frameW = frames[0]?.[0]?.length ?? 0;
  const image = new ImageData(frameW * frames.length, frameH);
  frames.forEach((grid, index) => {
    paintGrid(image, grid, index * frameW, 0, palette, alpha);
  });
  const canvas = canvasFromImage(image);
  const texture = scene.textures.addCanvas(key, canvas);
  if (!texture) return;
  scene.textures.addSpriteSheet('', texture, { frameWidth: frameW, frameHeight: frameH });
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** Nearest-neighbor scale. Used to lay the 24×24 mark flat on the floor at 24×14. */
export function scaleNearest(
  source: CanvasImageSource & { width: number; height: number },
  width: number,
  height: number,
): HTMLCanvasElement {
  const tmp = document.createElement('canvas');
  tmp.width = source.width;
  tmp.height = source.height;
  const tmpCtx = tmp.getContext('2d');
  if (!tmpCtx) throw new Error('Canvas 2D is unavailable');
  tmpCtx.drawImage(source, 0, 0);
  const src = tmpCtx.getImageData(0, 0, tmp.width, tmp.height).data;
  const image = new ImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(tmp.height - 1, Math.floor((y * tmp.height) / height));
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(tmp.width - 1, Math.floor((x * tmp.width) / width));
      const from = (sy * tmp.width + sx) * 4;
      const to = (y * width + x) * 4;
      image.data[to] = src[from] ?? 0;
      image.data[to + 1] = src[from + 1] ?? 0;
      image.data[to + 2] = src[from + 2] ?? 0;
      image.data[to + 3] = src[from + 3] ?? 0;
    }
  }
  return canvasFromImage(image);
}
