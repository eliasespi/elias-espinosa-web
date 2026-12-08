(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const banners = [...document.querySelectorAll('.project-banner')];
  const field = document.querySelector('.project-banner--fieldwork');
  const letters = field?.querySelector('.fieldwork-letters');
  const word = letters?.textContent || '';
  let typeTimer;
  let observer;
  function finishTyping() {
    clearTimeout(typeTimer);
    if (letters) letters.textContent = word;
    field?.classList.remove('is-typing');
  }
  function reveal(banner) {
    if (motion.matches || banner.classList.contains('is-entered')) return;
    banner.classList.add('is-entered');
    if (banner !== field || !letters) return;
    letters.textContent = '';
    banner.classList.add('is-typing');
    let i = 0;
    const type = () => {
      if (motion.matches) return finishTyping();
      letters.textContent = word.slice(0, ++i);
      if (i < word.length) {
        typeTimer = setTimeout(type, [115, 90, 145, 80, 130, 105, 90, 135][(i - 1) % 8]);
      } else {
        typeTimer = setTimeout(finishTyping, 1000);
      }
    };
    typeTimer = setTimeout(type, 260);
  }
  if (!motion.matches) {
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          reveal(entry.target);
        });
      }, { threshold: .28 });
      banners.forEach(banner => observer.observe(banner));
    } else banners.forEach(reveal);
  }
  motion.addEventListener('change', event => {
    if (event.matches) {
      observer?.disconnect();
      finishTyping();
      banners.forEach(banner => banner.classList.remove('is-entered'));
    }
  });
  field?.addEventListener('focusin', () => {
    observer?.unobserve(field);
    finishTyping();
  });
  window.addEventListener('pagehide', finishTyping);
})();
