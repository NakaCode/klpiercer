// Hero 3D: joias flutuando na área livre entre a foto e o título.
// As posições são relativas a essa área, então nada corta na borda da tela nem cobre o texto.
// Passe o mouse para ver o nome da peça; clique para ir à vitrine.
import * as THREE from 'three';
import { setupStudio, captive, horseshoe, barbell, labret, clicker, stud, easeOutBack, runWhileVisible } from './jewelry.js?v=20261210';

const root = document.documentElement;
const hero = document.querySelector('.hero');
const canvas = hero && hero.querySelector('.hero__canvas');
const title = hero && hero.querySelector('h1');
const photo = hero && hero.querySelector('.hero__frame');
const tip = hero && hero.querySelector('.hero__tip');

if (hero && canvas && title) init();

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const scene = new THREE.Scene();
  setupStudio(renderer, scene);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 0, 18);

  // u, v: posição na área livre (0 a 1, v de cima para baixo); z: profundidade;
  // size: diâmetro da peça como fração da altura da área. d = desktop, m = celular.
  const pieces = [
    { name: 'Ferradura',           make: () => horseshoe(), d: { u: 0.34, v: 0.5,  z: 0,    size: 1.0 },  m: { u: 0.5,  v: 0.55, z: 0,    size: 0.6 } },
    { name: 'Argola cravejada',    make: clicker,           d: { u: 0.82, v: 0.3,  z: -1,   size: 0.72 }, m: { u: 0.9,  v: 0.25, z: -1,   size: 0.38 } },
    { name: 'Labret com zircônia', make: labret,            d: { u: 0.98, v: 0.85, z: 0.5,  size: 0.62 }, m: { u: 0.9,  v: 0.85, z: 0.5,  size: 0.36 } },
    { name: 'Argola captive',      make: captive,           d: { u: 0.02, v: 0.35, z: -0.5, size: 0.72 }, m: { u: 0.06, v: 0.75, z: -0.5, size: 0.38 } },
    { name: 'Barra reta',          make: barbell,           d: { u: 0.58, v: 0.22, z: -2.5, size: 0.8 },  m: { u: 0.16, v: 0.2,  z: -2,   size: 0.44 } },
    { name: 'Ponto de luz',        make: () => stud(1),     d: { u: 0.5,  v: 0.9,  z: 1.5,  size: 0.2 },  m: { u: 0.64, v: 0.06, z: 1.2,  size: 0.13 } },
    { name: 'Ponto de luz',        make: () => stud(1),     d: { u: 0.7,  v: 0.95, z: -1.5, size: 0.15 }, m: null },
    { name: 'Ponto de luz',        make: () => stud(1),     d: { u: 0.16, v: 0.92, z: 1.2,  size: 0.16 }, m: { u: 0.36, v: 0.98, z: -1.5, size: 0.11 } }
  ];

  const group = new THREE.Group();
  scene.add(group);
  const rand = (a, b) => a + Math.random() * (b - a);

  pieces.forEach((p, i) => {
    const obj = p.make();
    // normaliza pela maior dimensão real (a esfera envolvente encolhia demais as argolas, que são planas)
    const box = new THREE.Box3().setFromObject(obj);
    const dims = box.getSize(new THREE.Vector3());
    obj.position.sub(box.getCenter(new THREE.Vector3()));
    const norm = new THREE.Group();
    norm.scale.setScalar(2 / Math.max(dims.x, dims.y, dims.z));
    norm.add(obj);
    obj.traverse((o) => { if (o.isMesh) o.userData.piece = p; });

    const spin = new THREE.Group();
    spin.add(norm);
    const holder = new THREE.Group();
    holder.add(spin);
    group.add(holder);
    Object.assign(p, {
      holder, spin, index: i, hover: 0, active: false, radius: 1, base: new THREE.Vector3(),
      phase: rand(0, Math.PI * 2),
      bob: rand(0.45, 0.8),
      speed: new THREE.Vector3(rand(-0.22, 0.22), rand(0.15, 0.4) * (Math.random() < 0.5 ? -1 : 1), rand(-0.1, 0.1))
    });
    spin.rotation.set(rand(-0.8, 0.8), rand(-Math.PI, Math.PI), rand(-0.5, 0.5));
  });

  let width = 1, height = 1, clipX = 0;
  const desktopMQ = window.matchMedia('(min-width: 821px)');

  function layout() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // mesma regra do CSS (a largura do hero não inclui a barra de rolagem, a media query inclui)
    const mobile = !desktopMQ.matches;
    camera.fov = mobile ? 34 : 28;
    camera.updateProjectionMatrix();

    const barH = parseFloat(getComputedStyle(root).getPropertyValue('--bar')) || 64;
    const gutter = clamp(width * 0.024, 16, 40);
    const titleTop = title.getBoundingClientRect().top - rect.top;
    const zone = { l: gutter, r: width - gutter, t: barH + 12, b: titleTop - (mobile ? 14 : 26) };
    clipX = 0;
    if (!mobile && photo) {
      const photoRight = photo.getBoundingClientRect().right - rect.left;
      zone.l = photoRight + 36;
      // nada é desenhado sobre a foto: a área de desenho começa na borda dela
      clipX = Math.ceil(photoRight + 2);
    }
    const zw = Math.max(80, zone.r - zone.l);
    const zh = Math.max(120, zone.b - zone.t);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // área estreita e alta (tablets) não pode gerar peças enormes e amontoadas
    const unit = Math.min(zh, zw * (mobile ? 0.8 : 0.42));

    pieces.forEach((p) => {
      const s = mobile ? p.m : p.d;
      p.active = !!s;
      p.holder.visible = !!s;
      if (!s) return;
      const r = (s.size * unit) / 2;
      const cx = clamp(zone.l + s.u * zw, zone.l + r, zone.l + zw - r);
      const cy = clamp(zone.t + s.v * zh, zone.t + r * 0.8, zone.t + zh - r * 0.8);
      const halfH = tan * (camera.position.z - s.z);
      const halfW = halfH * camera.aspect;
      p.base.set((cx / width * 2 - 1) * halfW, -(cy / height * 2 - 1) * halfH, s.z);
      p.radius = (r * 2 * halfH) / height;
    });
  }

  // ---------- Interação ----------
  const pointer = new THREE.Vector2();
  const target = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  let hovered = null;

  if (!reduceMotion) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      target.set((px / r.width) * 2 - 1, -((py / r.height) * 2 - 1));
      if (finePointer) pick(px, py);
    });
    hero.addEventListener('pointerleave', () => { target.set(0, 0); setHover(null); });
  }
  hero.addEventListener('click', (e) => {
    if (!hovered || e.target.closest('a, button')) return;
    document.dispatchEvent(new CustomEvent('kl:goto', { detail: '#joias' }));
  });

  function pick(px, py) {
    raycaster.setFromCamera(new THREE.Vector2((px / width) * 2 - 1, -(py / height) * 2 + 1), camera);
    const hit = raycaster.intersectObjects(group.children, true).find((h) => h.object.userData.piece);
    setHover(hit ? hit.object.userData.piece : null, px, py);
  }

  function setHover(p, px, py) {
    hovered = p;
    hero.classList.toggle('is-pointing', !!p);
    if (!tip) return;
    if (p) {
      tip.textContent = p.name;
      tip.style.transform = `translate(${px + 14}px, ${py + 14}px)`;
      tip.classList.add('is-on');
    } else tip.classList.remove('is-on');
  }

  // ---------- Animação ----------
  let scrollP = 0;
  let introStart = null;

  function frame(time, dt) {
    // as joias entram junto com o título (quando a página marca is-loaded)
    if (introStart === null && root.classList.contains('is-loaded')) introStart = time + 0.45;
    pointer.lerp(target, 0.05);
    group.rotation.y = pointer.x * 0.1;
    group.rotation.x = -pointer.y * 0.06;

    pieces.forEach((p) => {
      if (!p.active) return;
      const t = reduceMotion ? 1 : introStart === null ? 0 : clamp((time - introStart - p.index * 0.09) / 1.1, 0, 1);
      p.holder.scale.setScalar(Math.max(0.0001, p.radius * easeOutBack(t)));
      const bob = reduceMotion ? 0 : Math.sin(time * p.bob + p.phase) * p.radius * 0.12;
      const depth = 1 + p.base.z * 0.07;
      // ao rolar, as joias sobem em velocidades diferentes (as da frente mais rápido) e se afastam
      const lift = scrollP * (2.4 + (p.base.z + 3) * 0.7);
      p.holder.position.set(
        p.base.x + pointer.x * 0.16 * depth,
        p.base.y + bob - (1 - t) * 1.2 + pointer.y * 0.16 * depth + lift,
        p.base.z
      );
      if (!reduceMotion) {
        p.hover += ((hovered === p ? 1 : 0) - p.hover) * 0.08;
        const boost = 1 + p.hover * 5 + scrollP * 5;
        p.spin.rotation.x += p.speed.x * dt * boost;
        p.spin.rotation.y += p.speed.y * dt * boost;
        p.spin.rotation.z += p.speed.z * dt;
      }
    });
    renderer.setScissorTest(clipX > 0);
    if (clipX > 0) renderer.setScissor(clipX, 0, Math.max(1, width - clipX), height);
    renderer.render(scene, camera);
  }

  window.addEventListener('scroll', () => {
    const r = hero.getBoundingClientRect();
    scrollP = clamp(-r.top / r.height, 0, 1);
  }, { passive: true });

  const relayout = () => {
    layout();
    // limpa o canvas inteiro ao trocar de layout (com recorte ativo, sobras fora dele não seriam apagadas)
    renderer.setScissorTest(false);
    renderer.clear();
    if (reduceMotion) frame(0, 0);
  };
  desktopMQ.addEventListener('change', relayout);
  const ro = new ResizeObserver(relayout);
  ro.observe(hero);
  ro.observe(title);
  if (document.fonts) document.fonts.ready.then(relayout);
  layout();
  hero.classList.add('has-3d');

  if (reduceMotion) frame(0, 0);
  else runWhileVisible(hero, frame);
}
