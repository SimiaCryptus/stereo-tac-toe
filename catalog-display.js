/**
 * games/stereo-arcade/catalog-display.js
 * Custom 3D catalog backdrop for Stereo Arcade:
 * Twin-layer Magic-Eye autostereogram depth-dot wave field with subtle
 * cyan/magenta stereoscopic parallax ripples.
 */

export function createCatalogDisplay({ THREE, group, accentColor }) {
  const cols = 34;
  const rows = 14;
  const count = cols * rows;
  const basePos = new Float32Array(count * 3);
  const posA = new Float32Array(count * 3);
  const posB = new Float32Array(count * 3);

  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * 0.62;
      const y = -0.2 + r * 0.56;
      const z = -6.2;
      basePos[idx * 3] = x;
      basePos[idx * 3 + 1] = y;
      basePos[idx * 3 + 2] = z;
      posA[idx * 3] = x - 0.08;
      posA[idx * 3 + 1] = y;
      posA[idx * 3 + 2] = z;
      posB[idx * 3] = x + 0.08;
      posB[idx * 3 + 1] = y;
      posB[idx * 3 + 2] = z;
      idx++;
    }
  }

  const geoA = new THREE.BufferGeometry();
  geoA.setAttribute('position', new THREE.BufferAttribute(posA, 3));
  const geoB = new THREE.BufferGeometry();
  geoB.setAttribute('position', new THREE.BufferAttribute(posB, 3));

  const layerA = new THREE.Points(
    geoA,
    new THREE.PointsMaterial({ color: accentColor, size: 0.14, transparent: true, opacity: 0.72 })
  );
  const layerB = new THREE.Points(
    geoB,
    new THREE.PointsMaterial({ color: 0x00e5ff, size: 0.12, transparent: true, opacity: 0.55 })
  );
  group.add(layerA, layerB);

  return {
    update(dt, t) {
      const aArr = geoA.attributes.position.array;
      const bArr = geoB.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const bx = basePos[i * 3];
        const by = basePos[i * 3 + 1];
        const dist = Math.hypot(bx * 0.45, by - 3.2);
        const depth = Math.sin(dist * 1.4 - t * 2.1) * 1.2 + Math.cos(bx * 0.5 + t * 1.2) * 0.45;
        const shift = depth * 0.16;
        aArr[i * 3] = bx - shift;
        aArr[i * 3 + 2] = -6.2 + depth;
        bArr[i * 3] = bx + shift;
        bArr[i * 3 + 2] = -6.2 + depth;
      }
      geoA.attributes.position.needsUpdate = true;
      geoB.attributes.position.needsUpdate = true;
    },
  };
}
