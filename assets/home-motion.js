import { createTimeline, stagger } from './vendor/anime-5.0.1.esm.min.js';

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
      opacity: { from: .76, to: 1 },
      duration: 1450,
      ease: 'outQuart'
    }, 0)
    .add(name, {
      opacity: { from: .15, to: 1 },
      y: { from: 9, to: 0 },
      duration: 900,
      ease: 'outQuart'
    }, 100)
    .add(links, {
      opacity: { from: .12, to: 1 },
      y: { from: 10, to: 0 },
      duration: 720,
      delay: stagger(105),
      ease: 'outQuart'
    }, 380);

  if (rule) {
    intro.add(rule, {
      scaleX: { from: 0, to: 1 },
      opacity: { from: 0, to: 1 },
      duration: 950,
      ease: 'outQuart'
    }, 350);
  }

  document.addEventListener('focusin', finish);
  motion.addEventListener('change', onMotionChange);
  window.addEventListener('pagehide', finish);
  intro.play();
}
