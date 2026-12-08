import { createTimeline, stagger } from './vendor/anime-5.0.1.esm.min.js';

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const photograph = document.querySelector('.hero-photograph');
const links = [...document.querySelectorAll('.editorial-hero-action a')];

// One restrained opening sequence. The static page remains usable without JS.
if (photograph && links.length && !motion.matches) {
  let intro;
  const finish = () => intro?.complete();
  const cleanup = () => {
    photograph.style.removeProperty('transform');
    links.forEach(link => {
      link.style.removeProperty('transform');
      link.style.removeProperty('opacity');
    });
    document.removeEventListener('focusin', finish);
    motion.removeEventListener('change', finish);
  };
  intro = createTimeline({ autoplay: false, onComplete: cleanup });
  intro
    .add(photograph, { scale: { from: 1.035, to: 1 }, duration: 1700, ease: 'outQuart' }, 0)
    .add(links, {
      opacity: { from: .25, to: 1 },
      y: { from: 8, to: 0 },
      duration: 620,
      delay: stagger(75),
      ease: 'outCubic'
    }, 340);
  document.addEventListener('focusin', finish);
  motion.addEventListener('change', finish);
  intro.play();
}
