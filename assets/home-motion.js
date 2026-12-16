import { createTimeline, stagger } from './vendor/anime-5.0.1.esm.min.js';
import Ola from './vendor/ola-1.2.2.esm.js';

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const photograph = document.querySelector('.hero-photograph');
const name = document.querySelector('.home-name');
const links = [...document.querySelectorAll('.editorial-hero-action a')];
const rule = document.querySelector('.hero-rule');

// A single film-like opening; the original image and layout remain untouched.
if (photograph && name && links.length && !motion.matches) {
  const elements = [photograph, name, ...links, rule].filter(Boolean);
  let intro;
  const finish = () => intro?.complete();
  const onMotionChange = event => { if (event.matches) finish(); };
  const cleanup = () => {
    elements.forEach(element => {
      element.style.removeProperty('transform');
      element.style.removeProperty('opacity');
    });
    document.removeEventListener('focusin', finish);
    motion.removeEventListener('change', onMotionChange);
    window.removeEventListener('pagehide', finish);
  };

  intro = createTimeline({ autoplay: false, onComplete: cleanup });
  intro
    .add(photograph, {
      scale: { from: 1.045, to: 1 },
      opacity: { from: .88, to: 1 },
      duration: 1700,
      ease: 'outQuart'
    }, 0)
    .add(name, {
      opacity: { from: .52, to: 1 },
      y: { from: 18, to: 0 },
      duration: 900,
      ease: 'outQuart'
    }, 100)
    .add(links, {
      opacity: { from: .68, to: 1 },
      y: { from: 10, to: 0 },
      duration: 660,
      delay: stagger(65),
      ease: 'outQuart'
    }, 290);

  if (rule) {
    intro.add(rule, {
      scaleX: { from: 0, to: 1 },
      opacity: { from: 0, to: 1 },
      duration: 750,
      ease: 'outQuart'
    }, 350);
  }

  document.addEventListener('focusin', finish);
  motion.addEventListener('change', onMotionChange);
  window.addEventListener('pagehide', finish);
  intro.play();
}

// A tiny lift in photographic exposure follows a mouse and settles at rest.
const home = document.querySelector('.editorial-home');
const light = document.querySelector('.home-cursor-light');
const precisePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

if (home && light) {
  let frame = 0, active = false, position = null;
  let targetX = 0, targetY = 0, settledAt = 0;
  const duration = 180;

  function place(x, y) {
    light.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
  }

  function track(time) {
    frame = 0;
    if (!active || !position || document.hidden) return;
    const x = position.x, y = position.y;
    if (time >= settledAt) {
      place(targetX, targetY);
      return;
    }
    place(x, y);
    frame = requestAnimationFrame(track);
  }

  function hide() {
    light.classList.remove('is-visible');
    active = false;
    if (frame) cancelAnimationFrame(frame);
    frame = settledAt = 0;
    position = null;
  }

  home.addEventListener('pointermove', event => {
    if (motion.matches || !precisePointer.matches || event.pointerType !== 'mouse' || document.hidden) return hide();
    const bounds = home.getBoundingClientRect();
    const x = Math.max(0, Math.min(bounds.width, event.clientX - bounds.left));
    const y = Math.max(0, Math.min(bounds.height, event.clientY - bounds.top));
    if (active && x === targetX && y === targetY) return;
    targetX = x;
    targetY = y;
    if (!active) {
      position = Ola({ x, y }, duration);
      place(x, y);
      active = true;
      light.classList.add('is-visible');
      return;
    }
    position.set({ x, y });
    settledAt = performance.now() + duration;
    if (!frame) frame = requestAnimationFrame(track);
  }, { passive: true });

  home.addEventListener('pointerleave', hide);
  home.addEventListener('pointercancel', hide);
  window.addEventListener('blur', hide);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
  window.addEventListener('pagehide', hide);
  motion.addEventListener('change', hide);
  precisePointer.addEventListener('change', hide);
}

