import { BoxGeometry, CircleGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Scene } from "three";

const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function shadow(scene: Scene) {
  const mat = new MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0, depthWrite: false });
  const m = new Mesh(new CircleGeometry(9, 24), mat);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(1, 0.55, 1);
  scene.add(m);
  return {
    update(height: number, x: number, wide: number) {
      const k = Math.max(0, 1 - height / 40);
      mat.opacity = 0.55 * k;
      m.position.set(x, 0.05, 0);
      m.scale.set((0.5 + 0.5 * k) * wide, 0.55 * (0.5 + 0.5 * k), 1);
    },
  };
}

export function streaks(scene: Scene) {
  const mat = new MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.35 });
  const list = Array.from({ length: 16 }, (_, i) => {
    const m = new Mesh(new BoxGeometry(0.5, 7 + rnd(i + 3) * 8, 0.5), mat);
    m.position.set((rnd(i + 60) - 0.5) * 70, rnd(i + 70) * 60, 4 + rnd(i + 90) * 10);
    scene.add(m);
    return m;
  });
  return {
    update(dy: number, base: number, alpha: number) {
      mat.opacity = 0.35 * alpha;
      for (const m of list) {
        m.visible = alpha > 0.01;
        m.position.y += dy;
        if (m.position.y > base + 40) m.position.y -= 80;
        if (m.position.y < base - 40) m.position.y += 80;
      }
    },
  };
}

type Bit = { m: Mesh; vx: number; vy: number; vz: number; life: number };

export function dust(scene: Scene) {
  const mat = new MeshLambertMaterial({ color: "#8f88b5" });
  const bits: Bit[] = Array.from({ length: 18 }, () => {
    const m = new Mesh(new BoxGeometry(1.6, 1.6, 1.6), mat);
    m.visible = false;
    scene.add(m);
    return { m, vx: 0, vy: 0, vz: 0, life: 0 };
  });
  return {
    burst(x: number, power: number) {
      bits.forEach((b, i) => {
        const a = (i / bits.length) * Math.PI * 2 + rnd(i) * 0.4;
        const s = (14 + rnd(i + 7) * 14) * power;
        b.vx = Math.cos(a) * s;
        b.vz = Math.sin(a) * s * 0.6;
        b.vy = (10 + rnd(i + 11) * 14) * power;
        b.life = 1;
        b.m.position.set(x + Math.cos(a) * 3, 1, Math.sin(a) * 2);
        b.m.visible = true;
      });
    },
    update(dt: number) {
      for (const b of bits) {
        if (b.life <= 0) continue;
        b.life -= dt * 1.4;
        b.vy -= 60 * dt;
        b.m.position.x += b.vx * dt;
        b.m.position.y = Math.max(0.5, b.m.position.y + b.vy * dt);
        b.m.position.z += b.vz * dt;
        b.m.scale.setScalar(Math.max(0.01, b.life));
        b.m.visible = b.life > 0;
      }
    },
  };
}
