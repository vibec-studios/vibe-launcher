import { CanvasTexture, NearestFilter, SRGBColorSpace, Sprite, SpriteMaterial } from "three";

export function loadImage(url: string) {
  return new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = url;
  });
}

function pixelTexture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.magFilter = t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function skinTexture(img: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const scale = 64 / img.naturalWidth;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, 64, img.naturalHeight * scale);
  if (img.naturalHeight * scale === 32) {
    g.drawImage(c, 0, 16, 16, 16, 16, 48, 16, 16);
    g.drawImage(c, 40, 16, 16, 16, 32, 48, 16, 16);
  }
  return pixelTexture(c);
}

export function capeTexture(img: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d")!;
  const s = 64 / img.naturalWidth;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, 64, img.naturalHeight * s);
  return pixelTexture(c);
}

function label(text: string, height: number, bg: string | null) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = "40px Silkscreen, monospace";
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 24;
  c.height = 56;
  g.font = font;
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.fillStyle = "#fff";
  g.textBaseline = "middle";
  g.fillText(text, 12, 30);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map: t, depthWrite: false, fog: false, toneMapped: false, transparent: true }));
  s.scale.set((c.width / c.height) * height, height, 1);
  return s;
}

export const nameTag = (name: string, height = 3.4) => label(name, height, "rgba(0,0,0,0.38)");
export const sleepTag = (size: number) => label("Z", size, null);

export function disposeSprite(s: Sprite) {
  s.material.map?.dispose();
  s.material.dispose();
}
