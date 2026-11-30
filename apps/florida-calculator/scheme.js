// Interlace picks light or dark from a class or attribute, never from the system setting (plain-HTML gap, see
// docs/interlace-feedback.md). Follow the system setting here, before first paint.
(() => {
  const q = matchMedia('(prefers-color-scheme: dark)');
  const set = () => document.documentElement.setAttribute('data-scheme', q.matches ? 'dark' : 'light');
  set();
  q.addEventListener('change', set);
})();
