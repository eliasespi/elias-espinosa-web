import { animate } from './vendor/anime-5.0.1.esm.min.js';

// A consistent, restrained entrance for the four public inner pages.
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const active = new Map();
const seen = new WeakSet();

function enter(element, { delay = 0, distance = 5, duration = 440, from = .82 } = {}) {
  if (!element || motion.matches) return;
  active.get(element)?.complete();
  const animation = animate(element, {
    opacity: { from, to: 1 },
    ...(distance ? { y: { from: distance, to: 0 } } : {}),
    duration,
    delay,
    ease: 'outQuart',
    autoplay: false,
    onComplete: () => {
      element.style.removeProperty('opacity');
      if (distance) element.style.removeProperty('transform');
      active.delete(element);
    }
  });
  active.set(element, animation);
  animation.play();
}

function finish() {
  [...active.values()].forEach(animation => animation.complete());
}

motion.addEventListener('change', event => {
  if (event.matches) finish();
});
document.addEventListener('focusin', event => {
  // Never animate a control out from under keyboard navigation.
  for (const [element, animation] of [...active]) {
    if (element.contains(event.target)) animation.complete();
  }
});
window.addEventListener('pagehide', finish);
document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });

const heading = document.querySelector('.editorial-page-heading h1');
enter(heading, { distance: 6, duration: 480, from: .78 });
// Contact has no visual heading. Reveal the two links without moving their layout.
if (document.body.dataset.page === 'contact') {
  document.querySelectorAll('.contact-button').forEach((link, i) =>
    enter(link, { delay: 65 + i * 85, distance: 0, duration: 450, from: .74 })
  );
}
const caption = document.querySelector('.photo-coming-soon');
if (caption && !caption.hidden) enter(caption, { delay: 50, distance: 4, duration: 420 });

const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  let index = 0;
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    observer.unobserve(entry.target);
    const target = entry.target;
    enter(target, { delay: 50 + Math.min(index++, 4) * 45 });
  }
}, { threshold: .08 }) : null;

function watch(element) {
  if (!element || seen.has(element)) return;
  seen.add(element);
  if (observer) observer.observe(element);
  else enter(element);
}

document.querySelectorAll(
  '.about-profile-text p, .about-profile-photo, .project-accordion, .project-feature-copy, .project-feature-visual, .photo-studio-bar'
).forEach(watch);

// Collections are inserted asynchronously by the existing gallery.
const gallery = document.querySelector('#collections');
if (gallery) {
  const watchCollections = () => gallery.querySelectorAll('.photo-collection-link, .photo-frame').forEach(watch);
  watchCollections();
  new MutationObserver(watchCollections).observe(gallery, { childList: true });
  const image = document.querySelector('#photo-carousel-image');
  image?.addEventListener('load', () => {
    if (!image.closest('.photo-carousel')?.hidden) {
      enter(image, { distance: 0, duration: 400, from: .7 });
    }
  });
}

// Keep native accordion behavior while easing in the newly opened content.
document.querySelectorAll('.project-accordion').forEach(project => {
  project.addEventListener('toggle', () => {
    const body = project.querySelector('.project-accordion-body');
    if (project.open) enter(body, { distance: 4, duration: 300 });
    else active.get(body)?.complete();
  });
});

