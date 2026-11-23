import * as THREE from "three";

/* Liquid mercury you can grab, throw and split. Drag it: it follows with a spring and stretches along its velocity.
   Let go: it flies, bounces off the edges and wobbles. Tap it: a droplet breaks off and finds its way back. */
export function mercury(canvas, { size = 1.1, home = [0, 0.35] } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer);
  const room = new THREE.Scene(), sky = new THREE.SphereGeometry(10, 64, 32), col = [];
  for (let k = 0; k < sky.attributes.position.count; k++) { const y = sky.attributes.position.getY(k) / 10, g = y > 0 ? 0.35 + 0.5 * y : 0.35 + 0.33 * y; col.push(g, g, g); }
  sky.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  room.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (c, x, y, z, w, h, d) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); b.position.set(x, y, z); room.add(b); };
  panel(0xffffff, 0, 7, 0, 10, 0.2, 3); panel(0xffffff, -8, 1, 2, 0.2, 6, 2); panel(0xffffff, 8, 2, -1, 0.2, 4, 1.2); panel(0xffffff, 0, 0, -9, 14, 0.5, 0.2);
  panel(0x050505, 0, -2, 9, 18, 6, 0.2); panel(0x0a0a0a, -9, 0, -3, 0.2, 10, 5); panel(0x0a0a0a, 9, -1, 4, 0.2, 9, 4); panel(0x111111, 0, -6, 0, 20, 0.2, 20);
  scene.environment = pmrem.fromScene(room, 0.02).texture;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100); camera.position.set(0, 0, 9);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xf2f5f7, metalness: 1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05 });

  const blob = { r: size, p: new THREE.Vector2(...home), v: new THREE.Vector2(), hit: 0, mesh: null, base: null };
  blob.geo = new THREE.IcosahedronGeometry(1, 48); blob.base = blob.geo.attributes.position.array.slice();
  blob.mesh = new THREE.Mesh(blob.geo, mat); scene.add(blob.mesh);
  const drops = [], dropGeo = new THREE.SphereGeometry(1, 32, 24);

  let W = 1, H = 1;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    H = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z; W = H * camera.aspect;
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const pointer = new THREE.Vector2(), last = new THREE.Vector2(); let drag = null, downAt = 0, moved = 0, idle = 0;
  const toWorld = e => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width * 2 - 1) * W, -((e.clientY - r.top) / r.height * 2 - 1) * H); };
  canvas.addEventListener("pointerdown", e => {
    const w = toWorld(e); pointer.copy(w); last.copy(w); moved = 0; downAt = performance.now();
    const hitDrop = drops.find(d => d.p.distanceTo(w) < d.r * 1.6);
    drag = hitDrop || (w.distanceTo(blob.p) < blob.r * 1.15 ? blob : null);
    if (drag) { canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; e.preventDefault(); }
  });
  canvas.addEventListener("pointermove", e => {
    const w = toWorld(e); moved += w.distanceTo(pointer); pointer.copy(w);
    if (!drag) canvas.style.cursor = w.distanceTo(blob.p) < blob.r * 1.15 || drops.some(d => d.p.distanceTo(w) < d.r * 1.6) ? "grab" : "";
  });
  const up = () => {
    if (!drag) return;
    if (drag === blob && moved < 0.08 && performance.now() - downAt < 300) split();
    drag = null; canvas.style.cursor = "grab";
  };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  function split() {
    if (drops.length > 9 || blob.r < size * 0.7) return;
    const a = Math.random() * Math.PI * 2, r = blob.r * (0.16 + Math.random() * 0.1);
    blob.r = Math.cbrt(blob.r ** 3 - r ** 3);
    const d = { r, p: blob.p.clone().add(new THREE.Vector2(Math.cos(a), Math.sin(a)).multiplyScalar(blob.r + r)), v: new THREE.Vector2(Math.cos(a), Math.sin(a)).multiplyScalar(5 + Math.random() * 3), age: 0, mesh: new THREE.Mesh(dropGeo, mat) };
    scene.add(d.mesh); drops.push(d); blob.hit = 1;
  }
  function walls(o, bounce) {
    for (const [k, lim] of [["x", W], ["y", H]]) {
      if (o.p[k] > lim - o.r) { o.p[k] = lim - o.r; if (o.v[k] > 0) { o.hit = Math.min(1, Math.abs(o.v[k]) / 6); o.v[k] *= -bounce; } }
      if (o.p[k] < -lim + o.r) { o.p[k] = -lim + o.r; if (o.v[k] < 0) { o.hit = Math.min(1, Math.abs(o.v[k]) / 6); o.v[k] *= -bounce; } }
    }
  }
  const n3 = (x, y, z) => Math.sin(x * 1.7 + Math.sin(y * 1.3)) * Math.cos(y * 1.9 + Math.sin(z * 1.1)) * Math.sin(z * 1.5 + Math.cos(x * 1.2));
  const v = new THREE.Vector3(), clock = new THREE.Clock(), dir = new THREE.Vector2();
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let t = 0;
  (function frame() {
    const dt = Math.min(clock.getDelta(), 1 / 30); t += dt * (still ? 0.2 : 1);
    if (drag) {   // a stiff spring to the pointer, so it lags and stretches like a heavy liquid
      drag.v.add(pointer.clone().sub(drag.p).multiplyScalar(90 * dt)).multiplyScalar(0.82); idle = 0;
    } else {
      idle += dt;
      if (idle > 4) blob.v.add(new THREE.Vector2(...home).sub(blob.p).multiplyScalar(1.2 * dt));   // left alone, it drifts home
      blob.v.multiplyScalar(0.992);
    }
    blob.p.addScaledVector(blob.v, dt); walls(blob, 0.55);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.age += dt;
      if (drag !== d) { const pull = blob.p.clone().sub(d.p); d.v.addScaledVector(pull, (d.age > 1.2 ? 3.2 : 0.4) * dt).multiplyScalar(0.99); }
      d.p.addScaledVector(d.v, dt); walls(d, 0.7);
      if (d.age > 1.2 && d.p.distanceTo(blob.p) < blob.r + d.r * 0.4) {   // merge back
        blob.r = Math.cbrt(blob.r ** 3 + d.r ** 3); blob.v.addScaledVector(d.v, (d.r / blob.r) ** 3); blob.hit = Math.max(blob.hit, 0.5);
        scene.remove(d.mesh); drops.splice(i, 1); continue;
      }
      d.mesh.position.set(d.p.x, d.p.y, 0); d.mesh.scale.setScalar(d.r * (1 + 0.08 * Math.sin(t * 9 + i)));
    }
    blob.hit *= 0.93;
    const speed = blob.v.length(), stretch = Math.min(speed * 0.05, 0.35); dir.copy(blob.v).normalize();
    const p = blob.geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      v.set(blob.base[i], blob.base[i + 1], blob.base[i + 2]);
      const along = v.x * dir.x + v.y * dir.y;
      let k = 1 + 0.06 * n3(v.x * 2 + t * 0.6, v.y * 2 - t * 0.4, v.z * 2 + t * 0.3) + blob.hit * 0.12 * Math.sin(v.y * 8 + v.x * 5 + t * 20);
      k *= 1 + stretch * along * along - stretch * 0.35;
      p[i] = v.x * k; p[i + 1] = v.y * k; p[i + 2] = v.z * k * (1 - stretch * 0.2);
    }
    blob.geo.attributes.position.needsUpdate = true; blob.geo.computeVertexNormals();
    blob.mesh.position.set(blob.p.x, blob.p.y, 0); blob.mesh.scale.setScalar(blob.r); blob.mesh.rotation.z = Math.atan2(dir.y, dir.x) * 0;
    renderer.render(scene, camera); requestAnimationFrame(frame);
  })();
}
