import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { splitPropDetail } from "./propDetail";
import { makeContactShade } from "./contactShade";
import { makeWindsock } from "./windsock";
import { APRONS } from "@/lib/layout";

function props() {
  const source = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial(),
    3,
  );
  for (const [i, x] of [0, 55, 200].entries()) {
    source.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0));
    source.setColorAt(i, new THREE.Color(i * 0.25, 0.5, 1));
  }
  return source;
}
describe("ground prop detail", () => {
  it("keeps the complete, untouched collision batch and copies the right tint after a camera cut", () => {
    const source = props();
    const { near, far, update } = splitPropDetail(source, new THREE.BoxGeometry(), 70);
    const matrices = source.instanceMatrix.array.slice();
    const tints = source.instanceColor!.array.slice();
    const eye = new THREE.Vector3();
    update(eye);
    expect([source.visible, near.visible, far.visible]).toEqual([false, true, true]);
    expect([near.count, far.count]).toEqual([2, 1]);
    expect([near.userData.noCollide, far.userData.noCollide]).toEqual([true, true]);
    expect(source.userData.noCollide).toBeUndefined();
    update(eye.set(212, 0, 0));
    expect([near.count, far.count]).toEqual([1, 2]);
    expect(near.instanceMatrix.getComponent(0, 12)).toBe(200);
    expect(near.instanceColor!.getX(0)).toBe(0.5);
    expect(far.instanceColor!.getX(1)).toBe(0.25);
    expect(near.boundingSphere?.containsPoint(new THREE.Vector3(200, 0, 0))).toBe(true);
    expect(source.count).toBe(3);
    expect(source.instanceMatrix.array).toEqual(matrices);
    expect(source.instanceColor!.array).toEqual(tints);
  });
  it("does not re-upload in the dead band and hides empty draws", () => {
    const source = props();
    const { near, far, update } = splitPropDetail(source, new THREE.BoxGeometry(), 70);
    update(new THREE.Vector3(69, 0, 0));
    const v = near.instanceMatrix.version;
    update(new THREE.Vector3(77, 0, 0));
    expect(near.instanceMatrix.version).toBe(v);
    update(new THREE.Vector3(84, 0, 0));
    expect(near.count).toBe(1);
    update(new THREE.Vector3(400, 0, 0));
    expect([near.visible, far.count]).toEqual([false, 3]);
  });
  it("centres the shade under a rotated prop on the apron and excludes it from collisions", () => {
    const source = props();
    source.geometry.computeBoundingBox();
    source.count = 1;
    const [x, z] = APRONS[0]!.center;
    source.setMatrixAt(0, new THREE.Matrix4().makeRotationY(0.64).setPosition(x, 0, z));
    const shade = makeContactShade([source]);
    expect(shade.mesh.count).toBe(1);
    expect(shade.mesh.userData.noCollide).toBe(true);
    const m = new THREE.Matrix4();
    shade.mesh.getMatrixAt(0, m);
    expect(m.elements[13]).toBeCloseTo(0.094, 4);
    expect(m.elements[12]).toBeCloseTo(x);
    expect(m.elements[14]).toBeCloseTo(z);
    shade.dispose();
  });
});

it("keeps the fabric anchored and stops uploading at a frozen time", () => {
  const sleeve = makeWindsock(2);
  const points = sleeve.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  const ring = points.array.slice(0, 48);
  const original = points.array.slice(-48);
  const v = points.version;
  sleeve.update(0);
  expect(points.version).toBe(v);
  sleeve.update(2);
  expect(points.array.slice(0, 48)).toEqual(ring);
  expect(points.array.slice(-48)).not.toEqual(original);
  sleeve.update(0);
  expect(points.array.slice(-48)).toEqual(original);
  sleeve.dispose();
});
