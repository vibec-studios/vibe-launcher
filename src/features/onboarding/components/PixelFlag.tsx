import type { Lang } from "@/i18n";

const C: Record<string, string> = {
  k: "#1a1a1a",
  r: "#d7263d",
  y: "#ffcc00",
  w: "#f5f5f5",
  b: "#1f3fa3",
  g: "#1e9b4a",
  n: "#0a2a7a",
};

const FLAGS: Record<Lang, string[]> = {
  de: ["kkkkkkkkkkkk", "kkkkkkkkkkkk", "kkkkkkkkkkkk", "rrrrrrrrrrrr", "rrrrrrrrrrrr", "rrrrrrrrrrrr", "yyyyyyyyyyyy", "yyyyyyyyyyyy"],
  en: ["nnwrrwnwrrwn", "wnnwrrrrwnnw", "wwwwrrrrwwww", "rrrrrrrrrrrr", "rrrrrrrrrrrr", "wwwwrrrrwwww", "wnnwrrrrwnnw", "nnwrrwnwrrwn"],
  es: ["rrrrrrrrrrrr", "rrrrrrrrrrrr", "yyyyyyyyyyyy", "yyyyyyyyyyyy", "yyyyyyyyyyyy", "yyyyyyyyyyyy", "rrrrrrrrrrrr", "rrrrrrrrrrrr"],
  fr: ["bbbbwwwwrrrr", "bbbbwwwwrrrr", "bbbbwwwwrrrr", "bbbbwwwwrrrr", "bbbbwwwwrrrr", "bbbbwwwwrrrr", "bbbbwwwwrrrr", "bbbbwwwwrrrr"],
  pl: ["wwwwwwwwwwww", "wwwwwwwwwwww", "wwwwwwwwwwww", "wwwwwwwwwwww", "rrrrrrrrrrrr", "rrrrrrrrrrrr", "rrrrrrrrrrrr", "rrrrrrrrrrrr"],
  "pt-BR": ["gggggggggggg", "gggggyyggggg", "ggggyyyygggg", "gggyybbyyggg", "gggyybbyyggg", "ggggyyyygggg", "gggggyyggggg", "gggggggggggg"],
  tr: ["rrrrrrrrrrrr", "rrrwwrrrrrrr", "rrwwrrrrrrrr", "rrwrrrwrrrrr", "rrwrrwwwrrrr", "rrwwrrwrrrrr", "rrrwwrrrrrrr", "rrrrrrrrrrrr"],
};

export function PixelFlag({ lang, size = 18 }: { lang: Lang; size?: number }) {
  const rows = FLAGS[lang];
  return (
    <svg viewBox="0 0 12 8" width={size} height={(size * 8) / 12} shapeRendering="crispEdges" aria-hidden className="shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgb(0_0_0/0.35)]">
      {rows.map((row, y) => [...row].map((ch, x) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={C[ch]} />))}
    </svg>
  );
}
