// Interações e motion da página.
// Entrada do hero, títulos que sobem de uma máscara, barra superior, menu no celular,
// galeria horizontal, mapeamento que "acende", etapas que se iluminam,
// foto que acompanha o cursor e botão fixo do WhatsApp.
const root = document.documentElement;
root.classList.add('js');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const wide = window.matchMedia('(min-width: 821px)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let lenis = null;

// ---------- Entrada do hero: espera a fonte (no máximo 0,9 s) para o título não trocar de forma no meio ----------
const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
Promise.race([fontsReady, new Promise((r) => setTimeout(r, 900))]).then(() => {
  requestAnimationFrame(() => root.classList.add('is-loaded'));
});

// ---------- Títulos das seções: linhas sobem de dentro de uma máscara ao entrar na tela ----------
const splitTargets = reduceMotion ? [] : [...document.querySelectorAll(
  '.reel__head h2, .protocol__aside h2, .vitrine__head h2, .places__head h2, .baby__copy h2, .care__head h2'
)];

function splitLines(el) {
  if (!el.dataset.text) el.dataset.text = el.textContent.trim().replace(/\s+/g, ' ');
  const words = el.dataset.text.split(' ');
  el.textContent = '';
  const spans = words.map((w, i) => {
    const s = document.createElement('span');
    s.textContent = w;
    el.append(s);
    if (i < words.length - 1) el.append(' ');
    return s;
  });
  const lines = [];
  let top = null;
  spans.forEach((s) => {
    if (s.offsetTop !== top) { lines.push([]); top = s.offsetTop; }
    lines[lines.length - 1].push(s.textContent);
  });
  el.textContent = '';
  lines.forEach((words, i) => {
    const line = document.createElement('span');
    line.className = 'line';
    const inner = document.createElement('span');
    inner.style.setProperty('--i', i);
    inner.textContent = words.join(' ');
    line.append(inner);
    el.append(line);
  });
  el.classList.add('split');
}

const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    revealIO.unobserve(e.target);
  });
}, { rootMargin: '0px 0px -12% 0px' });

if (splitTargets.length) {
  fontsReady.then(() => {
    splitTargets.forEach((el) => { splitLines(el); revealIO.observe(el); });
    let lastW = window.innerWidth;
    let t;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (window.innerWidth === lastW) return;
        lastW = window.innerWidth;
        splitTargets.forEach(splitLines);
      }, 150);
    });
  });
}
// o sublinhado do "Agende seu horário" se desenha quando o título chega
const bookTitle = document.querySelector('.book__title');
if (bookTitle) revealIO.observe(bookTitle);
// cada item do "evite" é riscado quando entra na tela
document.querySelectorAll('.avoid__list li').forEach((li) => revealIO.observe(li));

// ---------- Barra superior ----------
const bar = document.querySelector('.bar');
const dock = document.querySelector('.dock');
const vitrine = document.querySelector('.vitrine');
let lastY = window.scrollY;

function updateBar() {
  const y = window.scrollY;
  bar.classList.toggle('is-solid', y > 24);
  // some ao descer, volta ao subir
  if (!root.classList.contains('menu-open')) {
    if (y < 240 || y < lastY - 4) bar.classList.remove('is-up');
    else if (y > lastY + 4) bar.classList.add('is-up');
  }
  lastY = y;
  if (vitrine) {
    const r = vitrine.getBoundingClientRect();
    const h = bar.offsetHeight;
    bar.classList.toggle('is-dark', r.top <= h / 2 && r.bottom >= h / 2);
    // o botão fixo inverte as cores sobre a seção preta
    const line = window.innerHeight - 40;
    if (dock) dock.classList.toggle('is-light', r.top <= line && r.bottom >= line);
  }
}
window.addEventListener('scroll', updateBar, { passive: true });
updateBar();

// seção atual destacada no menu
(() => {
  const links = [...document.querySelectorAll('.bar__nav a')];
  const inView = new Set();
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? inView.add(e.target.id) : inView.delete(e.target.id)));
    links.forEach((a) => a.classList.toggle('is-current', inView.has(a.getAttribute('href').slice(1))));
  }, { rootMargin: '-50% 0px -50% 0px' });
  links.forEach((a) => {
    const s = document.querySelector(a.getAttribute('href'));
    if (s) spy.observe(s);
  });
})();

// ---------- Menu (telas menores) ----------
const menuBtn = document.querySelector('.bar__menu');
const menu = document.getElementById('menu');

function setMenu(open) {
  if (!menu || !menuBtn || open === root.classList.contains('menu-open')) return;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.textContent = open ? 'Fechar' : 'Menu';
  if (open) {
    menu.hidden = false;
    void menu.offsetHeight; // aplica o estado inicial antes da transição
    bar.classList.remove('is-up', 'is-dark');
    root.classList.add('menu-open');
    if (lenis) lenis.stop();
    const first = menu.querySelector('a');
    if (first) first.focus({ preventScroll: true });
  } else {
    root.classList.remove('menu-open');
    if (lenis) lenis.start();
    updateBar();
    setTimeout(() => { if (!root.classList.contains('menu-open')) menu.hidden = true; }, 500);
  }
}
if (menuBtn) menuBtn.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
if (menu) menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
});
window.matchMedia('(min-width: 1101px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

// ---------- Âncoras internas (com rolagem suave quando disponível) ----------
function goTo(hash) {
  const target = hash.length > 1 && document.querySelector(hash);
  if (!target) return false;
  if (lenis) lenis.scrollTo(target, { offset: 0 });
  else target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  return true;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.classList.contains('skip')) return;
  setMenu(false);
  if (goTo(a.getAttribute('href'))) e.preventDefault();
});
// clique numa joia do hero leva à vitrine
document.addEventListener('kl:goto', (e) => goTo(e.detail));

// ---------- Botão fixo do WhatsApp: some quando outro botão de agendar está na tela ----------
(() => {
  const ctas = document.querySelectorAll('.hero__actions, .book__title, .baby .pill');
  if (!dock) return;
  const visible = new Set();
  dock.classList.add('is-hidden');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    dock.classList.toggle('is-hidden', visible.size > 0);
  });
  ctas.forEach((el) => io.observe(el));
})();

// ---------- Onde furar: foto que acompanha o cursor (desktop) ----------
(() => {
  const peek = document.querySelector('.peek');
  const img = peek && peek.querySelector('img');
  if (!peek || !img || !finePointer) return;
  let x = 0, y = 0, tx = 0, ty = 0, rot = 0, raf = 0;

  // lado direito do cursor; vira para a esquerda perto da borda e nunca sai da tela
  function goal() {
    const w = peek.offsetWidth, h = peek.offsetHeight;
    let gx = tx + 28;
    if (gx + w > window.innerWidth - 16) gx = tx - 28 - w;
    const gy = clamp(ty - h / 2, 80, window.innerHeight - h - 16);
    return [gx, gy];
  }
  function move() {
    const [gx, gy] = goal();
    const dx = gx - x;
    x += dx * 0.2;
    y += (gy - y) * 0.2;
    // inclina na direção do movimento
    rot += (clamp(dx * 0.05, -7, 7) - rot) * 0.2;
    peek.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg)`;
    raf = Math.abs(gx - x) + Math.abs(gy - y) + Math.abs(rot) > 0.3 ? requestAnimationFrame(move) : 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(move); };

  document.querySelectorAll('.places li[data-img]').forEach((li) => {
    li.addEventListener('pointerenter', (e) => {
      if (!wide.matches) return;
      img.src = li.dataset.img;
      tx = e.clientX; ty = e.clientY;
      if (!peek.classList.contains('is-on')) { [x, y] = goal(); rot = 0; }
      peek.classList.add('is-on');
      kick();
    });
    li.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; kick(); });
    li.addEventListener('pointerleave', () => peek.classList.remove('is-on'));
  });
})();

// ---------- Onde furar: no celular, tocar no local abre a foto ali mesmo ----------
(() => {
  const rows = [...document.querySelectorAll('.places li[data-img]')];
  function mode() {
    rows.forEach((li) => {
      if (wide.matches) {
        li.removeAttribute('role');
        li.removeAttribute('tabindex');
        li.removeAttribute('aria-expanded');
        li.classList.remove('is-open');
      } else {
        li.setAttribute('role', 'button');
        li.tabIndex = 0;
        li.setAttribute('aria-expanded', String(li.classList.contains('is-open')));
      }
    });
  }
  function toggle(li) {
    if (wide.matches) return;
    let shot = li.querySelector('.places__shot');
    if (!shot) {
      shot = document.createElement('div');
      shot.className = 'places__shot';
      const inner = document.createElement('div');
      const im = new Image();
      im.src = li.dataset.img;
      im.alt = '';
      im.width = 600;
      im.height = 600;
      inner.append(im);
      shot.append(inner);
      li.append(shot);
      void shot.offsetHeight;
    }
    const open = !li.classList.contains('is-open');
    li.classList.toggle('is-open', open);
    li.setAttribute('aria-expanded', String(open));
    setTimeout(() => document.dispatchEvent(new Event('kl:layout')), 520);
  }
  rows.forEach((li) => {
    li.addEventListener('click', () => toggle(li));
    li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(li); }
    });
  });
  wide.addEventListener('change', mode);
  mode();
})();

// ---------- Galeria: contador e barra de progresso ----------
const reel = document.querySelector('.reel');
const track = reel && reel.querySelector('.reel__track');
const viewport = reel && reel.querySelector('.reel__viewport');
const now = reel && reel.querySelector('.reel__now');
const fill = reel && reel.querySelector('.reel__progress span');
const shots = track ? [...track.children] : [];
const pad = (n) => String(n).padStart(2, '0');

function setReel(p) {
  const n = shots.length;
  if (now) now.textContent = pad(Math.round(p * (n - 1)) + 1);
  if (fill) fill.style.transform = `scaleX(${(p * (n - 1) + 1) / n})`;
}
if (reel) {
  reel.querySelector('.reel__total').textContent = pad(shots.length);
  setReel(0);
  viewport.addEventListener('scroll', () => {
    setReel(viewport.scrollLeft / Math.max(1, viewport.scrollWidth - viewport.clientWidth));
  }, { passive: true });
}

// ---------- Rolagem suave + motion ligado à rolagem (do CDN; a página funciona sem) ----------
if (!reduceMotion) {
  try {
    const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
      import('lenis'),
      import('gsap'),
      import('gsap/ScrollTrigger.js')
    ]);
    gsap.registerPlugin(ScrollTrigger);

    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    root.classList.add('has-motion');

    // Galeria fixada no desktop: a faixa corre na horizontal e cada foto desliza dentro da moldura
    const mm = gsap.matchMedia();
    mm.add('(min-width: 821px)', () => {
      reel.classList.add('is-pinned');
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: reel,
          start: 'top top',
          end: () => '+=' + distance(),
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
          onUpdate: (self) => setReel(self.progress)
        }
      });
      shots.forEach((li) => {
        gsap.fromTo(li.querySelector('img'), { xPercent: -6, scale: 1.14 }, {
          xPercent: 6,
          scale: 1.14,
          ease: 'none',
          scrollTrigger: { trigger: li, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true }
        });
      });
      return () => {
        reel.classList.remove('is-pinned');
        gsap.set(track, { clearProps: 'transform' });
      };
    });

    // Protocolo: a foto do mapeamento "acende" com a rolagem.
    // Desktop: a foto fica fixa ao lado das etapas e acende até a etapa 02 (Mapeamento) chegar ao meio da tela.
    // Celular: a foto vem antes das etapas, então acende enquanto ela mesma entra na tela.
    const mapImg = document.querySelector('.protocol__photo img');
    const mapStep = document.querySelector('.steps li:nth-child(2)');
    if (mapImg && mapStep) {
      const lightUp = (scrollTrigger) => gsap.fromTo(mapImg, { filter: 'brightness(0.3) saturate(0.35)' }, {
        filter: 'brightness(1) saturate(1)',
        ease: 'none',
        scrollTrigger: { ...scrollTrigger, scrub: true }
      });
      mm.add('(min-width: 821px)', () => { lightUp({ trigger: mapStep, start: 'top bottom', end: 'top 50%' }); });
      mm.add('(max-width: 820px)', () => { lightUp({ trigger: mapImg, start: 'top 95%', end: 'center 55%' }); });
    }

    // Etapas se iluminam uma a uma; a linha lateral acompanha
    gsap.utils.toArray('.steps li').forEach((li) => {
      ScrollTrigger.create({
        trigger: li,
        start: 'top 72%',
        onEnter: () => li.classList.add('is-on'),
        onLeaveBack: () => li.classList.remove('is-on')
      });
    });
    gsap.fromTo('.steps', { '--p': 0 }, {
      '--p': 1,
      ease: 'none',
      scrollTrigger: { trigger: '.steps', start: 'top 72%', end: 'bottom 72%', scrub: true }
    });

    // Cuidados: a régua de dias avança com a rolagem; a fase do dia marcado fica acesa
    const phases = document.querySelector('.phases');
    if (phases) {
      const marker = phases.querySelector('.phases__marker');
      const dayNum = marker.querySelector('b');
      const days = [...phases.querySelectorAll('.phases__days li')];
      let current = 0;
      const setDay = (p) => {
        marker.style.left = `${5 + p * 90}%`;
        const d = Math.min(10, Math.floor(p * 10) + 1);
        if (d === current) return;
        current = d;
        dayNum.textContent = d;
        days.forEach((li, i) => li.classList.toggle('is-today', i === d - 1));
        phases.classList.toggle('is-warm', d >= 6);
      };
      setDay(0);
      ScrollTrigger.create({ trigger: phases, start: 'top 75%', end: 'bottom 45%', onUpdate: (self) => setDay(self.progress) });
    }

    // Bebê: a foto assenta (zoom suave) enquanto entra
    gsap.fromTo('.baby__photo img', { scale: 1.16 }, {
      scale: 1,
      ease: 'none',
      scrollTrigger: { trigger: '.baby__photo', start: 'top bottom', end: 'bottom 75%', scrub: true }
    });

    // Fechamento: "Agende seu horário" desliza para o lugar
    gsap.fromTo('.book__title', { xPercent: 16 }, {
      xPercent: 0,
      ease: 'none',
      scrollTrigger: { trigger: '.book', start: 'top bottom', end: 'top 35%', scrub: true }
    });

    // mudanças de altura (fonte, imagens, fotos abertas na lista) recalculam os gatilhos
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    fontsReady.then(refresh);
    document.addEventListener('kl:layout', refresh);
  } catch (err) {
    // sem CDN: rolagem nativa, galeria com deslize horizontal e conteúdo todo visível
  }
}
