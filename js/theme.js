/* Global light / dark theme for SAMS — all pages */
(function () {
  const KEY = "sams.theme";
  const THEME_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><g class="ti-sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g><path class="ti-moon" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const root = document.documentElement;

  function preferred() {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (_) {}
    try {
      if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        return "dark";
      }
    } catch (_) {}
    return "light";
  }

  function apply(theme) {
    const t = theme === "dark" ? "dark" : "light";
    root.setAttribute("data-theme", t);
    try {
      localStorage.setItem(KEY, t);
    } catch (_) {}
    document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
      btn.setAttribute("aria-pressed", t === "dark" ? "true" : "false");
      btn.title = t === "dark" ? "Switch to light theme" : "Switch to dark theme";
      const label = btn.querySelector("[data-theme-label]");
      if (label) label.textContent = t === "dark" ? "Dark" : "Light";
    });
  }

  function toggle() {
    apply(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
  }

  // Apply immediately
  apply(preferred());

  function ensureToggle() {
    // Wire existing toggles
    document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
      const old = btn.querySelector("span[aria-hidden]");
      if (old && !btn.querySelector("svg")) old.outerHTML = THEME_ICON;
      if (btn.dataset.themeBound) return;
      btn.dataset.themeBound = "1";
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        toggle();
      });
    });

    // Inject into topbar if missing
    const topbar = document.querySelector(".topbar");
    if (topbar && !topbar.querySelector("[data-theme-toggle]")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary theme-toggle";
      btn.setAttribute("data-theme-toggle", "");
      btn.setAttribute("aria-label", "Toggle colour theme");
      btn.innerHTML = THEME_ICON + ' <span data-theme-label>Light</span>';
      // place before last child or at end
      topbar.appendChild(btn);
      btn.dataset.themeBound = "1";
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        toggle();
      });
    }

    // Inject into public header nav if missing
    const links = document.querySelector("header .links, .header .links");
    if (links && !document.querySelector("header [data-theme-toggle], .header [data-theme-toggle]")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn alt theme-toggle";
      btn.setAttribute("data-theme-toggle", "");
      btn.setAttribute("aria-label", "Toggle colour theme");
      btn.innerHTML = THEME_ICON + ' <span data-theme-label>Light</span>';
      links.insertBefore(btn, links.firstChild);
      btn.dataset.themeBound = "1";
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        toggle();
      });
    }

    apply(preferred());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureToggle);
  } else {
    ensureToggle();
  }

  window.SAMSTheme = { apply, toggle, preferred };
})();
