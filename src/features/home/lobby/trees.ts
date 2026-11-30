export type Put = (kind: "log" | "leaves", x: number, y: number, z: number) => void;

function layer(put: Put, x: number, y: number, z: number, rad: number, round: boolean) {
  for (let dx = -rad; dx <= rad; dx++)
    for (let dz = -rad; dz <= rad; dz++) {
      if (rad > 0 && Math.abs(dx) === rad && Math.abs(dz) === rad) continue;
      if (round && dx * dx + dz * dz > rad * rad + 1) continue;
      put("leaves", x + dx, y, z + dz);
    }
}

export function spruce(put: Put, x: number, base: number, z: number, r: () => number) {
  const height = 6 + Math.floor(r() * 4);
  const bare = 1 + Math.floor(r() * 2);
  const maxRad = 2 + Math.floor(r() * 2);
  const top = height - Math.floor(r() * 2);
  for (let y = 1; y <= top; y++) put("log", x, base + y, z);
  let rad = Math.floor(r() * 2);
  let limit = 1;
  let start = 0;
  for (let y = height + 1; y > bare; y--) {
    layer(put, x, base + y, z, rad, false);
    if (rad >= limit) {
      rad = start;
      start = 1;
      limit = Math.min(limit + 1, maxRad);
    } else rad++;
  }
}

export function megaSpruce(put: Put, x: number, base: number, z: number, r: () => number) {
  const height = 15 + Math.floor(r() * 6);
  for (let y = 1; y <= height; y++)
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put("log", x + dx, base + y, z + dz);
  const crown = Math.floor(height * 0.55);
  for (let i = 0; i <= crown; i++) {
    const rad = Math.min(4, Math.floor(i / 2.6) + (i > 1 ? 1 : 0));
    const y = base + height + 2 - i;
    for (const [dx, dz] of [[0, 0], [1, 1]]) layer(put, x + dx, y, z + dz, rad, true);
  }
}
