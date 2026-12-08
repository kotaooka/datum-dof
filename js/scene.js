import * as THREE from './vendor/three.min.js';
import { MODELS, poseFor, ARC, arcY, actualAt } from './models.js';
import { ROT } from './dof.js';

const DEG = Math.PI / 180;
const DATUM_VAR = { A: '--s1', B: '--s2', C: '--s3' };
const AXIS_VEC = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const ROT_AXIS = { u: 'x', v: 'y', w: 'z' };

const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function label(text, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  return new THREE.CSS2DObject(el);
}

function boxGeometry(v) {
  const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
  const pos = [];
  quads.forEach(([a, b, c, d]) => [a, b, c, a, c, d].forEach(i => pos.push(...v[i])));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function partGeometry(name, variant) {
  const m = MODELS[name];
  const actual = name === 'posplate' ? variant : null;
  if (name === 'tblock') {
    const [W, H, D] = m.size, up = variant === 'warp' ? m.warp : 0;
    return boxGeometry([[0, 0, 0], [W, 0, 0], [W, 0, D], [0, up, D], [0, H, 0], [W, H, 0], [W, H, D], [0, H, D]]);
  }
  if (name === 'block') {
    const g = new THREE.BoxGeometry(...m.size);
    g.translate(...m.center);
    return g;
  }
  if (name === 'skew') {
    const [W, H, D] = m.size, t = m.skewTop;
    return boxGeometry([[0, 0, 0], [W, 0, 0], [W, 0, D], [0, 0, D], [0, H, t], [W, H, t], [W, H, D], [0, H, D]]);
  }
  if (name === 'shaft') {
    const a = Math.asin(m.flat / m.radius);
    const s = new THREE.Shape();
    s.absarc(0, 0, m.radius, Math.PI - a, 2 * Math.PI + a, false);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: m.length, bevelEnabled: false, curveSegments: 64 });
    g.rotateY(Math.PI / 2);
    return g;
  }
  if (name === 'plate') {
    const [x0, x1, z0, z1] = m.rect;
    const s = new THREE.Shape();
    s.moveTo(x0, -z0); s.lineTo(x1, -z0); s.lineTo(x1, -z1); s.lineTo(x0, -z1); s.closePath();
    m.holes.forEach(([hx, hz]) => {
      const h = new THREE.Path();
      h.absarc(hx, -hz, m.holeR, 0, Math.PI * 2, true);
      s.holes.push(h);
    });
    const g = new THREE.ExtrudeGeometry(s, { depth: m.thick, bevelEnabled: false, curveSegments: 48 });
    g.rotateX(-Math.PI / 2);
    return g;
  }
  if (name === 'posplate') {
    const [W, H, D] = m.size;
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, -D); s.lineTo(0, -D); s.closePath();
    const h = new THREE.Path();
    h.absarc(m.hole.x, -m.hole.z, m.hole.r, 0, Math.PI * 2, true);
    s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 64 });
    g.rotateX(-Math.PI / 2);
    if (actual) {
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (Math.abs(Math.hypot(x - m.hole.x, z - m.hole.z) - m.hole.r) > 1e-3) continue;
        const [ax, az] = actualAt(actual, y);
        pos.setXYZ(i, x + ax - m.hole.x, y, z + az - m.hole.z);
      }
      g.computeVertexNormals();
    }
    return g;
  }
  if (name === 'arcblock') {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(ARC.width, 0);
    const n = 96;
    for (let i = 0; i <= n; i++) {
      const x = ARC.width * (1 - i / n);
      s.lineTo(x, arcY(x) + m.lift + m.wave * Math.sin(2 * Math.PI * x / 26));
    }
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: ARC.depth, bevelEnabled: false });
  }
}

function arcSheet(R, pivot) {
  const c = ARC.top - ARC.R;
  const a0 = Math.acos(ARC.cx / ARC.R), a1 = Math.PI - a0;
  const n = 64, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const th = a0 + (a1 - a0) * i / n;
    const x = ARC.cx + R * Math.cos(th), y = c + R * Math.sin(th);
    pos.push(x - pivot[0], y - pivot[1], -pivot[2], x - pivot[0], y - pivot[1], ARC.depth - pivot[2]);
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export class Viewer {
  constructor(host) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.appendChild(this.renderer.domElement);
    this.labels = new THREE.CSS2DRenderer();
    this.labels.domElement.className = 'labels';
    host.appendChild(this.labels.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 5000);
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 150;
    this.controls.maxDistance = 700;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(120, 260, 180);
    this.scene.add(sun);

    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.pose = new THREE.Group();
    this.pose.rotation.order = 'ZYX';
    this.wiggle = new THREE.Group();
    this.inner = new THREE.Group();
    this.pose.add(this.wiggle);
    this.wiggle.add(this.inner);
    this.world.add(this.pose);
    this.simGroup = new THREE.Group();
    this.world.add(this.simGroup);
    this.dofGroup = new THREE.Group();
    this.world.add(this.dofGroup);
    this.zoneOuter = new THREE.Group();
    this.world.add(this.zoneOuter);

    this.mats = {
      part: new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      edge: new THREE.LineBasicMaterial()
    };
    this.modelName = null;
    this.tween = null;
    this.play = null;
    this.onPlay = () => {};
    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
    this.applyTheme();
    this.resetView();
    this.renderer.setAnimationLoop(t => this.frame(t));
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  resetView() {
    const t = { tblock: [30, 22, 22], block: [30, 18, 22], skew: [30, 18, 22], shaft: [45, 0, 0], plate: [25, 5, 15], posplate: [34, 6, 26], arcblock: [40, 22, 20] }[this.modelName] || [30, 18, 22];
    const target = new THREE.Vector3(...t);
    const k = Math.max(1, 1.45 / (this.camera.aspect || 1.6)) * ({ posplate: 0.45, arcblock: 0.8, tblock: 0.8 }[this.modelName] || 1);
    const [dx, dy, dz] = this.modelName === 'tblock' ? [245, 70, 120] : [165, 120, 215];
    this.camera.position.set(target.x + dx * k, target.y + dy * k, target.z + dz * k);
    this.controls.target.copy(target);
    this.controls.update();
  }

  applyTheme() {
    this.colors = {
      ink: css('--ink'), muted: css('--muted'), accent: css('--accent'), line: css('--line'),
      zone: css('--s4'), ok: css('--ok'), ng: css('--ng'),
      A: css(DATUM_VAR.A), B: css(DATUM_VAR.B), C: css(DATUM_VAR.C),
      part: css('--part'), dark: document.documentElement.dataset.resolved === 'dark'
    };
    this.mats.part.color.set(this.colors.part);
    this.mats.edge.color.set(this.colors.ink);
    if (this.step) this.show(this.step, true);
  }

  buildPart(name, variant) {
    this.clearObj(this.inner);
    const g = partGeometry(name, variant);
    this.inner.add(new THREE.Mesh(g, this.mats.part));
    this.inner.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), this.mats.edge));
    this.modelName = name;
    this.partKey = name + ':' + (variant || '');
  }

  datumMat(letter, opacity) {
    return new THREE.MeshBasicMaterial({ color: this.colors[letter], transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
  }

  addTag(letter, pos) {
    const tag = label(letter, 'tag');
    tag.element.style.borderColor = this.colors[letter];
    tag.position.set(...pos);
    this.simGroup.add(tag);
  }

  planeSim(letter, dir, model) {
    const box = {
      y: { size: [150, 130], pos: [35, 0, 35], rot: [-90, 0, 0], tag: [-35, 0, 95] },
      z: { size: [150, 85], pos: [35, 42, 0], rot: [0, 0, 0], tag: [-35, 80, 0] },
      x: { size: [130, 85], pos: [0, 42, 35], rot: [0, 90, 0], tag: [0, 80, 95] }
    }[dir];
    if (model === 'shaft') Object.assign(box, { size: [90, 90], pos: [0, 0, 0], tag: [0, 40, 40] });
    if (model === 'tblock' && dir !== 'y') Object.assign(box, {
      z: { size: [150, 70], pos: [35, 32, -6], tag: [-35, 62, -6] },
      x: { size: [130, 70], pos: [-6, 32, 35], tag: [-6, 62, 95] }
    }[dir]);
    if (model === 'posplate') Object.assign(box, {
      y: { size: [120, 100], pos: [40, 0, 32], tag: [-20, 0, 82] },
      z: { size: [120, 36], pos: [40, 18, 0], tag: [-20, 34, 0] },
      x: { size: [100, 36], pos: [0, 18, 32], tag: [0, 30, 62] }
    }[dir]);
    const g = new THREE.PlaneGeometry(...box.size);
    const mesh = new THREE.Mesh(g, this.datumMat(letter, this.colors.dark ? 0.2 : 0.16));
    mesh.position.set(...box.pos);
    mesh.rotation.set(...box.rot.map(d => d * DEG));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: this.colors[letter] }));
    mesh.add(edge);
    this.simGroup.add(mesh);
    this.addTag(letter, box.tag);
  }

  sim(letter, spec, model, feature) {
    if (spec.kind === 'plane') return this.planeSim(letter, spec.dir, model);
    if (spec.kind === 'targets') return this.targetSim(letter, spec.dir, model, feature);
    if (spec.kind === 'tube') {
      const m = MODELS.shaft;
      const g = new THREE.CylinderGeometry(m.radius + 0.4, m.radius + 0.4, 110, 64, 1, true);
      g.rotateZ(Math.PI / 2);
      const mesh = new THREE.Mesh(g, this.datumMat(letter, 0.14));
      mesh.position.set(45, 0, 0);
      [-55, 0, 55].forEach(x => {
        const rr = m.radius + 0.4;
        const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 64 }, (_, i) => new THREE.Vector3(0, Math.cos(i / 64 * 2 * Math.PI) * rr, Math.sin(i / 64 * 2 * Math.PI) * rr))),
          new THREE.LineBasicMaterial({ color: this.colors[letter] }));
        ring.position.x = x;
        mesh.add(ring);
      });
      const axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-70, 0, 0), new THREE.Vector3(160, 0, 0)]),
        new THREE.LineDashedMaterial({ color: this.colors[letter], dashSize: 6, gapSize: 3 }));
      axis.computeLineDistances();
      this.simGroup.add(mesh, axis);
      this.addTag(letter, [150, 10, 0]);
      return;
    }
    if (spec.kind === 'flat') {
      const m = MODELS.shaft;
      const g = new THREE.PlaneGeometry(90, 40);
      const mesh = new THREE.Mesh(g, this.datumMat(letter, 0.2));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(40, m.flat + 0.3, 0);
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: this.colors[letter] })));
      this.simGroup.add(mesh);
      this.addTag(letter, [85, m.flat, -20]);
      return;
    }
    if (spec.kind === 'pin') {
      const m = MODELS.plate;
      const g = new THREE.CylinderGeometry(m.holeR - 0.2, m.holeR - 0.2, 34, 40);
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: this.colors[letter], roughness: 0.4, transparent: true, opacity: 0.75 }));
      mesh.position.set(spec.at[0], 12, spec.at[1]);
      this.simGroup.add(mesh);
      this.addTag(letter, [spec.at[0], 32, spec.at[1]]);
    }
  }

  targetSim(letter, dir, model, f) {
    this.planeSim(letter, dir, model);
    const m = MODELS.tblock, lift = new THREE.Vector3(...m.poses[0].p);
    const n = AXIS_VEC[dir];
    const inPlane = ['x', 'y', 'z'].filter(a => a !== dir).map(a => AXIS_VEC[a]);
    const mid = new THREE.Vector3(...m.center);
    const col = this.colors[letter];
    const pinMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 });
    const lineMat = new THREE.LineBasicMaterial({ color: col, transparent: true, depthTest: false });
    const r = 1.8;
    f.pts.forEach((pt, i) => {
      const face = new THREE.Vector3(...pt).add(lift);
      const base = face.clone().addScaledVector(n, -m.pin);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, m.pin - r, 20), pinMat);
      pin.position.copy(base).addScaledVector(n, (m.pin - r) / 2);
      pin.quaternion.setFromUnitVectors(AXIS_VEC.y, n);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), pinMat);
      tip.position.copy(face).addScaledVector(n, -r);
      const [a, b] = inPlane;
      const d1 = a.clone().add(b).multiplyScalar(2.6), d2 = a.clone().sub(b).multiplyScalar(2.6);
      const x = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
        face.clone().add(d1), face.clone().sub(d1), face.clone().add(d2), face.clone().sub(d2)]), lineMat);
      x.renderOrder = 25;
      const out = new THREE.Vector3(...pt).sub(mid);
      out.addScaledVector(n, -out.dot(n));
      if (out.lengthSq() < 1e-6) out.copy(inPlane.includes(AXIS_VEC.y) ? AXIS_VEC.y : inPlane[0]);
      const at = face.clone().addScaledVector(out.normalize(), 22);
      const lead = new THREE.Line(new THREE.BufferGeometry().setFromPoints([face, at]), lineMat);
      lead.renderOrder = 25;
      const el = document.createElement('div');
      el.className = 'tgt';
      el.style.borderColor = col;
      el.innerHTML = `<span></span><span>${letter}${i + 1}</span>`;
      const bub = new THREE.CSS2DObject(el);
      bub.position.copy(at);
      this.simGroup.add(pin, tip, x, lead, bub);
    });
    if (dir !== 'y') return;
    const c = f.pts.reduce((s, p) => s.add(new THREE.Vector3(p[0], 0, p[2])), new THREE.Vector3()).divideScalar(f.pts.length);
    const ring = f.pts.map(p => new THREE.Vector3(p[0], 0.3, p[2])).sort((p, q) => Math.atan2(p.z - c.z, p.x - c.x) - Math.atan2(q.z - c.z, q.x - c.x));
    const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring), new THREE.LineDashedMaterial({ color: col, dashSize: 3, gapSize: 2, transparent: true, depthTest: false }));
    outline.computeLineDistances();
    outline.renderOrder = 24;
    const g = new THREE.Vector3(m.center[0], 0.3, m.center[2]);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10), new THREE.MeshBasicMaterial({ color: this.colors.ink, transparent: true, depthTest: false }));
    dot.position.copy(g);
    dot.renderOrder = 26;
    const drop = new THREE.Line(new THREE.BufferGeometry().setFromPoints([mid.clone().add(lift), g]), new THREE.LineDashedMaterial({ color: this.colors.ink, dashSize: 2, gapSize: 2, transparent: true, depthTest: false }));
    drop.computeLineDistances();
    drop.renderOrder = 24;
    const gl = label('重心', 'act-l');
    gl.position.copy(g).add(new THREE.Vector3(10, 0, 4));
    this.simGroup.add(outline, dot, drop, gl);
  }

  dim(a, b, text, at, on) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]),
      new THREE.LineBasicMaterial({ color: this.colors.muted, transparent: true, opacity: on ? 1 : 0.35, depthTest: false }));
    line.renderOrder = 30;
    const tag = label(text, on ? 'ted' : 'ted off');
    tag.position.set(...at);
    this.simGroup.add(line, tag);
  }

  buildZone(step, refs) {
    this.clearObj(this.zoneOuter);
    this.zoneOuter.position.set(0, 0, 0);
    this.zoneOuter.quaternion.identity();
    this.zonePivot = null;
    if (!step.zone) return;
    const m = MODELS[step.model];
    const fill = new THREE.MeshBasicMaterial({ color: this.colors.zone, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
    const edge = new THREE.LineBasicMaterial({ color: this.colors.zone });
    if (step.zone === 'pos') {
      const pv = [m.hole.x, m.size[1] / 2, m.hole.z];
      const H = m.size[1] + 4;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(m.zone.r, m.zone.r, H, 48, 1, true), fill);
      cyl.renderOrder = 15;
      this.zoneOuter.add(cyl);
      [-H / 2, H / 2].forEach(y => {
        const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 48 }, (_, i) => new THREE.Vector3(Math.cos(i / 48 * 2 * Math.PI) * m.zone.r, y, Math.sin(i / 48 * 2 * Math.PI) * m.zone.r))), edge);
        this.zoneOuter.add(ring);
      });
      const axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -H / 2 - 10, 0), new THREE.Vector3(0, H / 2 + 14, 0)]),
        new THREE.LineDashedMaterial({ color: this.colors.zone, dashSize: 3, gapSize: 2 }));
      axis.computeLineDistances();
      this.zoneOuter.add(axis);
      const tag = label('公差域', 'zone-l');
      tag.position.set(0, H / 2 + 18, 0);
      this.zoneOuter.add(tag);
      this.zonePivot = pv;
      const y = m.size[1] + 0.4;
      this.dim([0, y, m.hole.z], [m.hole.x, y, m.hole.z], String(m.hole.x), [m.hole.x / 2, y, m.hole.z], refs.includes('C'));
      this.dim([m.hole.x, y, 0], [m.hole.x, y, m.hole.z], String(m.hole.z), [m.hole.x, y, m.hole.z / 2], refs.includes('B'));
      const [a, b] = m.actual[step.actual].map(p => new THREE.Vector3(...p));
      const col = !step.verdict ? this.colors.ink : step.verdict.ok ? this.colors.ok : this.colors.ng;
      const act = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: col, transparent: true, depthTest: false }));
      act.renderOrder = 31;
      const al = label('実際の穴の軸', 'act-l');
      al.position.copy(a).add(new THREE.Vector3(14, -4, 6));
      this.simGroup.add(act, al);
      if (step.verdict) {
        step.verdict.ends.forEach(e => {
          const pt = label('', 'pt ' + (e.in ? 'ok' : 'ng'));
          pt.position.set(e.at[0], e.y, e.at[1]);
          this.simGroup.add(pt);
        });
        const w = step.verdict.worst;
        const from = new THREE.Vector3(w.at[0], w.y, w.at[1]);
        const to = new THREE.Vector3(m.hole.x, w.y, m.hole.z);
        const dl = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), new THREE.LineBasicMaterial({ color: w.in ? this.colors.ok : this.colors.ng, transparent: true, depthTest: false }));
        dl.renderOrder = 32;
        const dt = label('φ' + (step.verdict.dev * 2).toFixed(2), 'dev-l ' + (w.in ? 'ok' : 'ng'));
        dt.position.copy(from).add(new THREE.Vector3(15, 1, 0));
        this.simGroup.add(dl, dt);
      }
    }
    if (step.zone === 'prof') {
      const pv = [ARC.cx, ARC.top, ARC.depth / 2];
      [ARC.R - m.zone.half, ARC.R + m.zone.half].forEach(R => {
        const sh = new THREE.Mesh(arcSheet(R, pv), fill);
        sh.renderOrder = 15;
        this.zoneOuter.add(sh);
        this.zoneOuter.add(new THREE.LineSegments(new THREE.EdgesGeometry(arcSheet(R, pv), 20), edge));
      });
      const tag = label('公差域', 'zone-l');
      tag.position.set(0, 10, -ARC.depth / 2);
      this.zoneOuter.add(tag);
      this.zonePivot = pv;
      const z = ARC.depth + 0.5;
      this.dim([ARC.cx, 0, z], [ARC.cx, ARC.top, z], String(ARC.top), [ARC.cx + 4, ARC.top / 2, z], refs.includes('A'));
      this.dim([0, 4, z], [ARC.cx, 4, z], String(ARC.cx), [ARC.cx / 2, 4, z], refs.includes('B'));
      const r = label('R' + ARC.R, 'ted');
      r.position.set(14, arcY(14) + 6, z);
      this.simGroup.add(r);
    }
    this.zoneOuter.position.set(...this.zonePivot);
  }

  contacts(points, letter) {
    const g = new THREE.SphereGeometry(1.8, 16, 12);
    const mat = new THREE.MeshBasicMaterial({ color: this.colors[letter], transparent: true, depthTest: false });
    points.forEach(p => {
      const s = new THREE.Mesh(g, mat);
      s.position.set(...p);
      s.renderOrder = 10;
      this.simGroup.add(s);
    });
  }

  clearObj(g) {
    const keep = new Set([this.mats.part, this.mats.edge]);
    g.traverse(o => {
      if (o.isCSS2DObject) o.element.remove();
      if (o.geometry) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach(m => { if (!keep.has(m)) m.dispose(); });
    });
    g.clear();
  }

  buildSims(step, applied) {
    this.clearObj(this.simGroup);
    const m = MODELS[step.model];
    applied.forEach(f => this.sim(f.label, m.sims[f.label], step.model, f));
    const cset = m.contactsBy ? m.contactsBy[step.pose] : m.contacts;
    if (cset) applied.forEach(f => cset[f.label] && this.contacts(cset[f.label], f.label));
    this.probe = null;
    if (step.pose && m.probe) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color: this.colors.ink, transparent: true, depthTest: false }));
      line.renderOrder = 30;
      const tag = label('', 'measure');
      this.simGroup.add(line, tag);
      this.probe = { line, tag, local: new THREE.Vector3(...m.probe) };
    }
  }

  buildDof(free) {
    this.clearObj(this.dofGroup);
    const col = this.colors.accent;
    const mk = (opacity) => ({
      line: new THREE.LineBasicMaterial({ color: col, transparent: true, opacity, depthTest: false }),
      mesh: new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity, depthTest: false })
    });
    const on = mk(1);
    const cone = new THREE.ConeGeometry(2.6, 8, 16);
    const L = 58;
    this.dofLabels = {};
    ['x', 'y', 'z'].forEach(a => {
      const isFree = free.includes(a);
      const isRotFree = free.includes(ROT[a]);
      const grp = new THREE.Group();
      const dir = AXIS_VEC[a];
      if (isFree) {
        const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([dir.clone().multiplyScalar(-L), dir.clone().multiplyScalar(L)]), on.line);
        ln.renderOrder = 20;
        grp.add(ln);
        [1, -1].forEach(sg => {
          const c = new THREE.Mesh(cone, on.mesh);
          c.position.copy(dir).multiplyScalar(sg * L);
          c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().multiplyScalar(sg));
          c.renderOrder = 20;
          grp.add(c);
        });
        const lb = label(a, 'dof-l');
        lb.position.copy(dir).multiplyScalar(L + 9);
        grp.add(lb);
        this.dofLabels[a] = lb;
      }
      if (isRotFree) {
        const r = 11;
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const th = (i / 40) * 1.5 * Math.PI;
          pts.push(new THREE.Vector3(Math.cos(th) * r, Math.sin(th) * r, 0));
        }
        const arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), on.line);
        arc.renderOrder = 20;
        const head = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6, 12), on.mesh);
        head.position.copy(pts[pts.length - 1]);
        head.rotation.z = -Math.PI / 2;
        head.renderOrder = 20;
        const ring = new THREE.Group();
        ring.add(arc, head);
        ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        ring.position.copy(dir).multiplyScalar(L - 16);
        const lb = label(ROT[a], 'dof-l rot');
        lb.position.set(r + 6, r + 4, 0);
        ring.add(lb);
        this.dofLabels[ROT[a]] = lb;
        grp.add(ring);
      }
      this.dofGroup.add(grp);
    });
  }

  show(step, instant) {
    const { applied, free } = step.state;
    const variant = step.zone === 'pos' && step.verdict ? step.actual : step.warp ? 'warp' : null;
    this.step = step;
    if (this.modelName !== step.model) { this.buildPart(step.model, variant); this.resetView(); instant = true; }
    else if (this.partKey !== step.model + ':' + (variant || '')) this.buildPart(step.model, variant);
    this.stop();
    this.buildSims(step, applied);
    this.buildZone(step, applied.map(f => f.label));
    const ghost = !!step.zone || step.model === 'tblock';
    this.mats.part.transparent = ghost;
    this.mats.part.opacity = ghost ? ({ pos: 0.35, prof: 0.6 }[step.zone] || 0.72) : 1;
    this.mats.part.depthWrite = !ghost;
    this.mats.part.needsUpdate = true;
    this.buildDof(free);
    const m = MODELS[step.model];
    const center = (m.pivotAt && m.pivotAt[step.k]) || m.center;
    this.wiggle.position.set(...center);
    this.inner.position.set(...center.map(v => -v));
    this.pivot = center;
    const target = poseFor(step.model, step);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...target.r.map(d => d * DEG), 'ZYX'));
    const p = new THREE.Vector3(...target.p);
    if (instant) {
      this.pose.position.copy(p); this.pose.quaternion.copy(q); this.tween = null;
    } else {
      this.tween = { t0: performance.now(), p0: this.pose.position.clone(), q0: this.pose.quaternion.clone(), p, q };
    }
  }

  start(free, motion) {
    if (motion) {
      const [a, b] = motion.axis.map(([x, z]) => new THREE.Vector3(x, 0, z));
      const u = b.clone().sub(a).normalize();
      const down = new THREE.Vector3().crossVectors(u, new THREE.Vector3(motion.n[0], 0, motion.n[1])).y > 0 ? -1 : 1;
      this.play = { t0: performance.now(), motion, a, u, sign: down };
      return;
    }
    if (!free.length) return;
    this.play = { t0: performance.now(), free };
  }

  motionAt(el) {
    const { motion } = this.play;
    const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    if (motion.kind === 'tip') {
      if (el < 1000) return (el / 1000) ** 2;
      if (el < 2400) return 1;
      if (el < 3000) return 1 - ease((el - 2400) / 600);
      return null;
    }
    if (el >= 3600) return null;
    const p = el % 1200;
    if (p < 200) return ease(p / 200);
    if (p < 600) return 1;
    if (p < 800) return 1 - ease((p - 600) / 200);
    return 0;
  }

  stop() {
    this.play = null;
    this.wiggle.position.set(...(this.pivot || [0, 0, 0]));
    this.wiggle.quaternion.identity();
    if (this.zonePivot) { this.zoneOuter.position.set(...this.zonePivot); this.zoneOuter.quaternion.identity(); }
    this.playing = null;
    this.onPlay(null);
  }

  frame(now) {
    if (this.tween) {
      const k = Math.min(1, (now - this.tween.t0) / 700);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.pose.position.lerpVectors(this.tween.p0, this.tween.p, e);
      this.pose.quaternion.slerpQuaternions(this.tween.q0, this.tween.q, e);
      if (k >= 1) this.tween = null;
    }
    const center = new THREE.Vector3(...(this.pivot || [0, 0, 0]));
    this.pose.updateMatrixWorld();
    if (this.zonePivot) this.dofGroup.position.set(...this.zonePivot);
    else this.dofGroup.position.copy(center.clone().applyMatrix4(this.pose.matrixWorld));
    if (this.probe) {
      this.inner.updateMatrixWorld();
      const w = this.probe.local.clone().applyMatrix4(this.inner.matrixWorld);
      const base = w.clone().setY(0);
      this.probe.line.geometry.setFromPoints([base, w]);
      this.probe.tag.position.copy(base.clone().lerp(w, 0.5)).add(new THREE.Vector3(6, 0, 0));
      this.probe.tag.element.textContent = w.y.toFixed(1) + ' mm';
    }
    if (this.play && this.play.motion) {
      const f = this.motionAt(Math.max(0, now - this.play.t0));
      if (f === null) this.stop();
      else {
        const { a, u, sign, motion } = this.play;
        const q = new THREE.Quaternion().setFromAxisAngle(u, sign * f * motion.deg * DEG);
        const c = new THREE.Vector3(...this.pivot);
        this.wiggle.quaternion.copy(q);
        this.wiggle.position.copy(c.sub(a).applyQuaternion(q).add(a));
        const d = motion.dof || motion.kind;
        if (this.playing !== d) { this.playing = d; this.onPlay(d); }
      }
    } else if (this.play) {
      const per = 1600;
      const el = Math.max(0, now - this.play.t0);
      const idx = Math.floor(el / per);
      if (idx >= this.play.free.length * 2) { this.stop(); }
      else {
        const d = this.play.free[idx % this.play.free.length];
        const s = Math.sin((el % per) / per * Math.PI * 2);
        if (this.zonePivot) {
          const z = this.zoneOuter;
          z.position.set(...this.zonePivot);
          z.quaternion.identity();
          if ('xyz'.includes(d)) z.position.add(AXIS_VEC[d].clone().multiplyScalar(s * 10));
          else z.quaternion.setFromAxisAngle(AXIS_VEC[ROT_AXIS[d]], s * 14 * DEG);
          if (this.playing !== d) { this.playing = d; this.onPlay(d); }
          this.controls.update();
          this.renderer.render(this.scene, this.camera);
          this.labels.render(this.scene, this.camera);
          return;
        }
        this.wiggle.position.set(...this.pivot);
        this.wiggle.quaternion.identity();
        const worldDir = a => AXIS_VEC[a].clone().applyQuaternion(this.pose.quaternion.clone().invert());
        if ('xyz'.includes(d)) this.wiggle.position.add(worldDir(d).multiplyScalar(s * 10));
        else this.wiggle.quaternion.setFromAxisAngle(worldDir(ROT_AXIS[d]).normalize(), s * 14 * DEG);
        if (this.playing !== d) { this.playing = d; this.onPlay(d); }
      }
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }
}
