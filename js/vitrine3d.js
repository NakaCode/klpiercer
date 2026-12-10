// Vitrine 3D: uma joia por célula, todas num único canvas (viewport + scissor).
// Passe o cursor para inclinar e acelerar; arraste para girar.
import * as THREE from 'three';
import { setupStudio, horseshoe, barbell, labret, clicker, captive, studPost, easeOutBack, runWhileVisible } from './jewelry.js?v=20261210';

const grid = document.querySelector('.vitrine__grid');
const canvas = grid && grid.querySelector('.vitrine__canvas');

if (grid && canvas) init();

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (err) {
    return;
  }
  renderer.setScissorTest(true);
  renderer.setClearColor(0x000000, 0);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  setupStudio(renderer, scene, { exposure: 1.0, light: false });

  const makers = {
    stud: () => studPost(),
    clicker: () => clicker(),
    horseshoe: () => horseshoe({ withGems: true }),
    labret: () => labret(),
    barbell: () => barbell(),
    captive: () => captive()
  };

  const cells = [...grid.querySelectorAll('.jewel')].map((el, i) => {
    const obj = (makers[el.dataset.jewel] || makers.stud)();
    // normaliza o tamanho: cabe num raio de 1.15
    const sphere = new THREE.Box3().setFromObject(obj).getBoundingSphere(new THREE.Sphere());
    obj.scale.setScalar(1.15 / sphere.radius);
    const holder = new THREE.Group();
    const center = sphere.center.clone().multiplyScalar(1.15 / sphere.radius);
    obj.position.sub(center);
    holder.add(obj);
    holder.visible = false;
    holder.rotation.set(0.35, i * 0.9, 0);
    scene.add(holder);

    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0.15, 6.2);
    camera.lookAt(0, 0, 0);

    const cell = { i, el, label: el.querySelector('h3'), holder, camera, tilt: new THREE.Vector2(), target: new THREE.Vector2(), hover: 0, spin: 0.35, drag: false, lastX: 0 };

    el.addEventListener('pointerenter', () => { cell.hovering = true; });
    el.addEventListener('pointerleave', () => { cell.hovering = false; cell.target.set(0, 0); cell.drag = false; });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      cell.target.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
      if (cell.drag) {
        const dx = e.clientX - cell.lastX;
        cell.lastX = e.clientX;
        holder.rotation.y += dx * 0.012;
        cell.spin = dx * 0.5;
      }
    });
    el.addEventListener('pointerdown', (e) => { cell.drag = true; cell.lastX = e.clientX; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointerup', () => { cell.drag = false; });
    el.addEventListener('pointercancel', () => { cell.drag = false; });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        holder.rotation.y += e.key === 'ArrowLeft' ? -0.3 : 0.3;
        e.preventDefault();
        if (reduceMotion) frame(0, 0);
      }
    });
    return cell;
  });

  function resize() {
    const r = grid.getBoundingClientRect();
    renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
  }

  // entrada: as joias surgem girando, uma a uma, quando a vitrine chega na tela
  let startT = null;

  function frame(time, dt) {
    const gr = grid.getBoundingClientRect();
    if (startT === null && gr.top < window.innerHeight * 0.78) startT = time;
    renderer.setScissor(0, 0, gr.width, gr.height);
    renderer.setViewport(0, 0, gr.width, gr.height);
    renderer.clear();

    cells.forEach((c) => {
      const r = c.el.getBoundingClientRect();
      const x = r.left - gr.left;
      // a joia ocupa a área acima do nome
      const label = r.bottom - c.label.getBoundingClientRect().top + 4;
      const y = gr.bottom - r.bottom + label;
      const h = r.height - label;
      if (h <= 0) return;

      const it = reduceMotion ? 1 : startT === null ? 0 : Math.min(1, Math.max(0, (time - startT - c.i * 0.12) / 1.1));
      c.holder.scale.setScalar(Math.max(0.0001, easeOutBack(it)));

      if (!reduceMotion) {
        c.hover += ((c.hovering ? 1 : 0) - c.hover) * 0.08;
        c.tilt.lerp(c.target, 0.08);
        if (!c.drag) {
          c.spin += ((0.35 + c.hover * 1.4) - c.spin) * 0.04;
          c.holder.rotation.y += c.spin * dt + (1 - it) * dt * 7;
        }
        c.holder.rotation.x = 0.35 + c.tilt.y * 0.35;
        c.holder.rotation.z = -c.tilt.x * 0.15;
        c.holder.position.y = Math.sin(time * 0.9 + c.holder.rotation.y * 0.1) * 0.04;
      }

      c.camera.aspect = r.width / h;
      c.camera.updateProjectionMatrix();
      renderer.setViewport(x, y, r.width, h);
      renderer.setScissor(x, y, r.width, h);

      scene.children.forEach((o) => { if (o.isGroup) o.visible = o === c.holder; });
      renderer.render(scene, c.camera);
    });
  }

  new ResizeObserver(() => { resize(); if (reduceMotion) frame(0, 0); }).observe(grid);
  resize();

  if (reduceMotion) frame(0, 0);
  else runWhileVisible(grid, frame);
}
