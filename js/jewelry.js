// Biblioteca de joias 3D (three.js) usada no hero e na vitrine.
import * as THREE from 'three';

// Estúdio fotográfico: fundo grafite com softboxes brancas e um rebatedor quente.
// O contraste entre faixas claras e escuras é o que faz o metal parecer metal.
export function setupStudio(renderer, scene, { exposure = 1, light = true } = {}) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;

  const env = new THREE.Scene();
  env.background = new THREE.Color(light ? '#b9b9bd' : '#7a7a7e');
  // softboxes ovais: reflexos arredondados, como luz de estúdio de verdade (retângulos viravam "ícones" nas esferas)
  const plane = new THREE.CircleGeometry(0.5, 48);
  const panel = (hex, power, pos, size) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide });
    const m = new THREE.Mesh(plane, mat);
    m.position.set(...pos);
    m.scale.set(size[0], size[1], 1);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel('#ffffff', 4.0, [0, 7, 3], [12, 3.5]);   // softbox de cima
  panel('#ffffff', 3.0, [-7, 1, 3], [2.4, 10]);  // faixa esquerda
  panel('#ffffff', 2.4, [7, -1, 1], [1.8, 10]);  // faixa direita
  panel('#fff1dc', 2.0, [0, -5, 6], [14, 2]);    // rebatedor quente embaixo
  panel('#ffffff', 1.1, [0, 1, 9], [7, 5]);      // luz frontal suave: o centro das esferas fica claro, sem "ícone"
  // bandeiras pretas: dão contorno ao metal e facetas escuras às zircônias
  panel('#000000', 1, [5, 3, -6], [1.6, 12]);
  panel('#000000', 1, [-4, -2, -6], [12, 1.4]);
  panel('#000000', 1, [-6, 4, -2], [1.2, 10]);
  panel('#000000', 1, [3, -6, 2], [8, 1.2]);
  panel('#000000', 1, [6, 2, 5], [1.0, 8]);
  panel('#000000', 1, [-3, 5, 6], [6, 0.8]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
}

// ---------- Materiais ----------
export const materials = {
  silver: new THREE.MeshPhysicalMaterial({ color: '#DCDCE0', metalness: 1, roughness: 0.08 }),
  gold: new THREE.MeshPhysicalMaterial({ color: '#E8C07A', metalness: 1, roughness: 0.13 }),
  // Zircônia: facetas espelhadas com leve iridescência
  zircon: new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF', metalness: 1, roughness: 0.0,
    iridescence: 0.9, iridescenceIOR: 2.1, iridescenceThicknessRange: [180, 820],
    flatShading: true
  })
};
const { silver, gold, zircon } = materials;

// ---------- Geometrias base ----------
// lapidação brilhante simplificada: mesa, coroa, cintura e pavilhão
const gemGeo = new THREE.LatheGeometry([
  new THREE.Vector2(0, -0.52),
  new THREE.Vector2(0.38, -0.2),
  new THREE.Vector2(0.6, 0.04),
  new THREE.Vector2(0.6, 0.1),
  new THREE.Vector2(0.5, 0.2),
  new THREE.Vector2(0.34, 0.3),
  new THREE.Vector2(0, 0.3)
], 16);
const ballGeo = new THREE.SphereGeometry(1, 48, 32);

export function gem(scale = 1) {
  const m = new THREE.Mesh(gemGeo, zircon);
  m.scale.setScalar(scale);
  return m;
}

function ball(r, mat) {
  const m = new THREE.Mesh(ballGeo, mat);
  m.scale.setScalar(r);
  return m;
}

// Arco de torus com a abertura centrada embaixo; devolve o ângulo das pontas.
function arc(radius, tube, gap, mat) {
  const sweep = Math.PI * 2 - gap;
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 32, 200, sweep), mat);
  const start = -Math.PI / 2 + gap / 2;
  mesh.rotation.z = start;
  return { mesh, a: start, b: start + sweep };
}

const at = (r, ang) => new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, 0);

// ---------- Joias ----------

// Argola captive: aro aberto com a bolinha presa na abertura.
// A abertura é estreita o bastante para as pontas do aro entrarem na bolinha.
export function captive() {
  const g = new THREE.Group();
  g.add(arc(1, 0.085, 0.24, silver).mesh);
  const bead = ball(0.22, silver);
  bead.position.set(0, -1, 0);
  g.add(bead);
  return g;
}

// Ferradura (circular barbell), como a do logo
export function horseshoe({ metal = gold, withGems = false } = {}) {
  const g = new THREE.Group();
  const { mesh, a, b } = arc(1, 0.075, Math.PI * 0.52, metal);
  g.add(mesh);
  [a, b].forEach((ang) => {
    const pos = at(1, ang);
    const end = ball(0.17, metal);
    end.position.copy(pos);
    g.add(end);
    if (withGems) {
      const s = gem(0.2);
      s.position.copy(pos).add(new THREE.Vector3(0, 0, 0.16));
      s.rotation.x = Math.PI / 2;
      g.add(s);
    }
  });
  return g;
}

// Barra reta (industrial, mamilo)
export function barbell() {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 32), silver);
  bar.rotation.z = Math.PI / 2;
  g.add(bar);
  [-1.15, 1.15].forEach((x) => {
    const end = ball(0.17, silver);
    end.position.x = x;
    g.add(end);
  });
  return g;
}

// Labret com zircônia em garra
export function labret() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 64), gold);
  disc.position.y = -0.55;
  g.add(disc);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 24), gold));
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.16, 48), gold);
  bezel.position.y = 0.58;
  g.add(bezel);
  const stone = gem(0.42);
  stone.position.y = 0.66 + 0.52 * 0.42;
  g.add(stone);
  g.position.y = -0.1;
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}

// Argola cravejada com zircônias na frente
export function clicker() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.1, 32, 200), gold));
  for (let i = 0; i < 7; i++) {
    const ang = THREE.MathUtils.degToRad(-165 + i * 25);
    const s = gem(0.14);
    s.position.set(Math.cos(ang) * 0.8, Math.sin(ang) * 0.8, 0.1);
    s.rotation.x = Math.PI / 2;
    g.add(s);
  }
  return g;
}

// Ponto de luz: zircônia em garra com pino
export function stud(scale = 0.5) {
  const g = new THREE.Group();
  const stone = gem(scale);
  g.add(stone);
  return g;
}

// Ponto de luz com pino, para a vitrine
export function studPost() {
  const g = new THREE.Group();
  const stone = gem(0.62);
  stone.position.y = 0.5;
  g.add(stone);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.18, 0.2, 48), silver);
  cup.position.y = 0.38;
  g.add(cup);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.0, 24), silver);
  post.position.y = -0.2;
  g.add(post);
  return g;
}

export const easeOutBack = (x) => {
  const c1 = 1.4, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

// Roda o loop só enquanto o elemento está na tela e a aba visível.
export function runWhileVisible(el, tick) {
  let running = false;
  let inView = false;
  const clock = new THREE.Clock();

  function loop() {
    if (!running) return;
    tick(clock.elapsedTime, Math.min(clock.getDelta(), 0.05));
    requestAnimationFrame(loop);
  }
  function start() {
    if (running) return;
    running = true;
    clock.getDelta();
    requestAnimationFrame(loop);
  }
  function stop() { running = false; }

  clock.start();
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView && !document.hidden) start(); else stop();
  }).observe(el);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else if (inView) start();
  });
  return clock;
}
