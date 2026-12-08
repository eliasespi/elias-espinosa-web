(() => {
  const banner = document.querySelector('.about-banner');
  if (!banner) return;
  const track = banner.querySelector('.about-banner-track');
  const reel = banner.querySelector('.about-banner-reel');
  const pause = banner.querySelector('.about-banner-pause');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const duplicate = reel.cloneNode(true);
  duplicate.setAttribute('aria-hidden', 'true');
  duplicate.querySelectorAll('[fetchpriority]').forEach(img => img.removeAttribute('fetchpriority'));
  track.append(duplicate);
  let paused = false;
  const sync = () => {
    banner.classList.toggle('is-animated', !reducedMotion.matches);
    banner.classList.toggle('is-paused', paused);
    pause.hidden = reducedMotion.matches;
    pause.setAttribute('aria-label', paused ? 'Resume photo carousel' : 'Pause photo carousel');
  };
  pause.addEventListener('click', () => {
    paused = !paused;
    sync();
  });
  reducedMotion.addEventListener('change', sync);
  sync();
})();
