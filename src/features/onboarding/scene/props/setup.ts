import type * as THREE from "three";

export type Setup = {
  group: THREE.Group;
  seat: THREE.Vector3;
  screen: { center: THREE.Vector3; width: number; height: number };
  focus: THREE.Vector3;
  update(dt: number, t: number): void;
};
