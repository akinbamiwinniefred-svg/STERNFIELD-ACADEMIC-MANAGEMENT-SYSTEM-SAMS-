/* SAMS enhancements: launch splash, scroll reveal, ripple, footers, header shadow.
   Load in <head> (it must run before the page paints so the splash can cover it). */
(function () {
  "use strict";
  var doc = document.documentElement;
  var me = document.currentScript;
  var base = me && me.src ? me.src.replace(/js\/enhance\.js.*$/, "") : "";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var logo = base + "assets/images/logo.jpeg";

  /* ---------- 1. Launch splash: three-second glitch, then two-second clean logo on every page load ---------- */
  try {
    /* First 3 seconds glitch; final 2 seconds show the clean, steady SAMS logo. */
    /* Show the launch splash only on role dashboard pages.
       Keep index.html, login pages, and all feature pages unchanged. */
    var path = (window.location.pathname || "").toLowerCase().replace(/\\/g, "/");
    var parts = path.split("/").filter(Boolean);
    // Homepage means the application-root index only. ResultCraft also has an index.html,
    // but it is a feature page and must never receive the launch splash.
    var isHomePage = path === "/" || (parts.length === 1 && parts[0] === "index.html");
    // Only role dashboard documents receive the splash. All other pages remain untouched.
    var isRoleDashboard = /\/(admin|class-teacher|subject-teacher|student|teacher)\/(dashboard|[a-z-]+-dashboard)\.html$/.test(path);
    if (!reduce && (isHomePage || isRoleDashboard)) {
      doc.classList.add("sams-splash");
      var s = document.createElement("div");
      s.id = "sams-splash";
      s.setAttribute("aria-hidden", "true");
      s.innerHTML = '<div class="sp-wrap"><span class="sp-ring"></span>' +
        '<div class="sp-logo"><img src="' + logo + '" alt=""><img class="g1" src="' + logo + '" alt=""><img class="g2" src="' + logo + '" alt=""></div>' +
        '<div class="sp-name">SAMS</div><div class="sp-sub">Sternfield Academic Management System</div><div class="sp-bar"></div></div>';
      doc.appendChild(s);
      var finished = false;
      var finish = function () {
        if (finished) return; finished = true;
        s.classList.add("out");
        doc.classList.remove("sams-splash");
        setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 800);
      };
      /* Total splash duration: 5 seconds: 3 seconds glitch + 2 seconds clean logo. */
      setTimeout(finish, 5000);
      setTimeout(finish, 5400);       // safety net; finish() is idempotent
    }
  } catch (e) { doc.classList.remove("sams-splash"); }

  function ready(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }

  ready(function () {
    document.documentElement.classList.add("page-motion-ready");
    var year = new Date().getFullYear();

    /* ---------- 2. Footers for pages that do not have one ---------- */
    if (!document.querySelector("footer")) {
      var authBox = document.querySelector("main.auth .authbox");
      var appMain = document.querySelector(".sidebar ~ main, .app main, main.main");
      if (authBox) {
        var af = document.createElement("div");
        af.className = "auth-foot";
        af.innerHTML = '© ' + year + ' Sternfield College · SAMS<br><a href="' + base + 'portal.html">Portal</a>·<a href="' + base + 'how-it-works.html">How it works</a>·<a href="' + base + 'index.html">Home</a>';
        authBox.appendChild(af);
      } else if (appMain) {
        var f = document.createElement("footer");
        f.className = "app-foot";
        f.innerHTML = '<div class="app-foot-brand"><img src="' + logo + '" alt=""><span>Sternfield College · SAMS</span></div>' +
          '<div class="app-foot-links"><a href="' + base + 'index.html">Home</a><a href="' + base + 'how-it-works.html">How it works</a><a href="' + base + 'portal.html">Portal</a></div>' +
          '<span>© ' + year + ' Sternfield College</span>';
        (appMain.querySelector(".content") || appMain).appendChild(f);
      }
    }
    document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = year; });
    document.querySelectorAll("[data-top]").forEach(function (b) {
      b.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
    });

    /* ---------- 3. Scroll reveal ---------- */
    var targets = document.querySelectorAll(
      ".hero .container > *, .section .eyebrow, .section h2, .section-head, .cards > *, .roles > *, .steps > *, .grid2 > *, " +
      ".feature-card, .stat, .panel, .sub-card, .sfoot-top > *");
    var seen = new Set();
    targets.forEach(function (el) {
      if (seen.has(el) || el.closest("[hidden], dialog")) return;
      seen.add(el);
      var idx = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty("--d", Math.min(idx, 5) * 90 + "ms");
      el.classList.add("reveal");
    });
    var items = document.querySelectorAll(".reveal");
    if (reduce || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var el = e.target;
          el.classList.add("in");
          io.unobserve(el);
          // Once it has appeared, drop the reveal helper classes so normal hover effects work smoothly.
          setTimeout(function () { el.classList.remove("reveal", "in"); el.style.removeProperty("--d"); }, 1300 + (parseInt(el.style.getPropertyValue("--d"), 10) || 0));
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
      items.forEach(function (el) { io.observe(el); });
    }

    /* ---------- 4. Button ripple ---------- */
    document.addEventListener("pointerdown", function (e) {
      var btn = e.target.closest && e.target.closest(".btn, .authbox button, .feature-actions a");
      if (!btn || btn.disabled) return;
      var r = btn.getBoundingClientRect();
      var size = Math.max(r.width, r.height);
      var dot = document.createElement("span");
      dot.className = "ripple";
      dot.style.width = dot.style.height = size + "px";
      dot.style.left = (e.clientX - r.left - size / 2) + "px";
      dot.style.top = (e.clientY - r.top - size / 2) + "px";
      btn.appendChild(dot);
      setTimeout(function () { if (dot.parentNode) dot.parentNode.removeChild(dot); }, 650);
    });

    /* ---------- 5. Header shadow once you scroll ---------- */
    var bars = document.querySelectorAll(".header, .topbar");
    if (bars.length) {
      var onScroll = function () { bars.forEach(function (b) { b.classList.toggle("scrolled", window.scrollY > 8); }); };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }
  });


  /* Clear local role session when signing out */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a");
    if (!a) return;
    var href = (a.getAttribute("href") || "") + " " + (a.textContent || "");
    if (/sign\s*out|log\s*out|portal\.html/i.test(href) && /sign\s*out|log\s*out/i.test(a.textContent || href)) {
      try { sessionStorage.removeItem("sams.session"); } catch (err) {}
      if (window.SAMS_AUTH && window.SAMS_AUTH.clearLocalSession) window.SAMS_AUTH.clearLocalSession();
    }
  });

})();