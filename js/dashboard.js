// Ensure theme script is present on every dashboard page
(function ensureTheme() {
  if (window.SAMSTheme) return;
  const existing = document.querySelector('script[src*="theme.js"]');
  if (existing) return;
  const s = document.createElement('script');
  // Resolve relative to this script's path when possible
  const scripts = document.getElementsByTagName('script');
  let base = '../js/theme.js';
  for (let i = 0; i < scripts.length; i++) {
    const src = scripts[i].src || '';
    if (src.indexOf('dashboard.js') !== -1) {
      base = src.replace('dashboard.js', 'theme.js');
      break;
    }
  }
  s.src = base;
  s.async = false;
  document.head.appendChild(s);
})();

