/* SAMS WhatsApp-style school broadcast (Sternfield theme)
   Full-page chat + image/file attachments (local demo stores data URLs)
*/
(function () {
  "use strict";
  var KEY = "sams.broadcast.v2";
  var MAX_FILE_BYTES = 1.5 * 1024 * 1024; // keep localStorage safer

  function section() {
    try { return localStorage.getItem("sams.activeSection") || "college"; }
    catch (e) { return "college"; }
  }

  function readAll() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }

  function writeAll(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function fmtTime(iso) {
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (e) { return ""; }
  }

  function fmtDay(iso) {
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "";
      var today = new Date();
      var yday = new Date();
      yday.setDate(today.getDate() - 1);
      if (d.toDateString() === today.toDateString()) return "Today";
      if (d.toDateString() === yday.toDateString()) return "Yesterday";
      return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
    } catch (e) { return ""; }
  }

  function currentRole() {
    try {
      var s = JSON.parse(sessionStorage.getItem("sams.session") || "null");
      if (s && s.role) return s.role;
    } catch (e) {}
    var path = (location.pathname || "").toLowerCase();
    if (path.indexOf("/admin/") !== -1) return "admin";
    if (path.indexOf("/student/") !== -1) return "student";
    if (path.indexOf("/teacher/") !== -1 || path.indexOf("/class-teacher/") !== -1 || path.indexOf("/subject-teacher/") !== -1) return "teacher";
    return "guest";
  }

  function visibleTo(msg, role) {
    if (role === "admin") return true;
    var aud = (msg.audience || "both").toLowerCase();
    if (aud === "both" || aud === "everyone") return role === "teacher" || role === "student";
    if (aud === "teachers") return role === "teacher";
    if (aud === "students") return role === "student";
    return false;
  }

  function audienceLabel(aud) {
    aud = (aud || "both").toLowerCase();
    if (aud === "teachers") return "Teachers";
    if (aud === "students") return "Students";
    return "Everyone";
  }

  function extLabel(name, type) {
    var n = (name || "").split(".").pop() || "";
    if (n && n.length <= 5) return n.toUpperCase();
    if (type && type.indexOf("/") !== -1) return type.split("/").pop().slice(0, 5).toUpperCase();
    return "FILE";
  }

  function renderAttachments(list) {
    if (!list || !list.length) return "";
    return '<div class="wa-attach">' + list.map(function (a) {
      if (a.kind === "image" && a.dataUrl) {
        return '<img src="' + esc(a.dataUrl) + '" alt="' + esc(a.name || "Image") + '" loading="lazy">';
      }
      return '<a class="wa-file" href="' + esc(a.dataUrl || "#") + '" download="' + esc(a.name || "file") + '">' +
        '<span class="wa-file-icon">' + esc(extLabel(a.name, a.type)) + '</span>' +
        '<span>' + esc(a.name || "Attachment") + '</span>' +
      '</a>';
    }).join("") + '</div>';
  }

  function renderFeed(host, options) {
    options = options || {};
    var role = currentRole();
    var sec = section();
    var items = readAll()
      .filter(function (m) { return !m.section || m.section === sec || m.section === "all"; })
      .filter(function (m) { return visibleTo(m, role); })
      .sort(function (a, b) { return String(a.createdAt || "").localeCompare(String(b.createdAt || "")); });

    if (!items.length) {
      host.innerHTML = '<div class="wa-empty">No messages yet' +
        (role === "admin" ? ". Send the first announcement below." : ".") +
        "</div>";
      return;
    }

    var html = [];
    var lastDay = "";
    items.forEach(function (m) {
      var day = fmtDay(m.createdAt);
      if (day && day !== lastDay) {
        html.push('<div class="wa-day">' + esc(day) + "</div>");
        lastDay = day;
      }
      var isAdminView = !!options.admin;
      var bubbleClass = "wa-bubble" + (isAdminView ? " wa-out" : "");
      html.push(
        '<div class="' + bubbleClass + '">' +
          '<div class="wa-meta">' +
            '<span class="wa-from">Admin</span>' +
            '<span class="wa-aud">' + esc(audienceLabel(m.audience)) + "</span>" +
          "</div>" +
          (m.title ? '<div class="wa-title">' + esc(m.title) + "</div>" : "") +
          (m.message ? '<div class="wa-body">' + esc(m.message) + "</div>" : "") +
          renderAttachments(m.attachments) +
          '<div class="wa-foot">' +
            (isAdminView ? '<button type="button" class="wa-del" data-id="' + esc(m.id) + '">Delete</button>' : "") +
            '<span class="wa-time">' + esc(fmtTime(m.createdAt)) + "</span>" +
          "</div>" +
        "</div>"
      );
    });
    host.innerHTML = html.join("");
    host.scrollTop = host.scrollHeight;
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      if (file.size > MAX_FILE_BYTES) {
        reject(new Error("File too large (max about 1.5MB for local demo)."));
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        resolve({
          kind: file.type && file.type.indexOf("image/") === 0 ? "image" : "file",
          name: file.name,
          type: file.type || "application/octet-stream",
          size: file.size,
          dataUrl: reader.result
        });
      };
      reader.onerror = function () { reject(new Error("Could not read file.")); };
      reader.readAsDataURL(file);
    });
  }

  function initAdmin(root) {
    var feed = root.querySelector("[data-wa-feed]");
    var form = root.querySelector("[data-wa-form]");
    var status = root.querySelector("[data-wa-status]");
    var previews = root.querySelector("[data-wa-previews]");
    var fileInput = root.querySelector('[data-wa-files]');
    if (!feed || !form) return;

    var pending = [];

    function refresh() { renderFeed(feed, { admin: true }); }

    function renderPreviews() {
      if (!previews) return;
      if (!pending.length) {
        previews.innerHTML = "";
        return;
      }
      previews.innerHTML = pending.map(function (a, i) {
        if (a.kind === "image") {
          return '<div class="wa-preview"><img src="' + esc(a.dataUrl) + '" alt=""><button type="button" class="wa-preview-remove" data-remove="' + i + '" aria-label="Remove">×</button></div>';
        }
        return '<div class="wa-preview"><div class="wa-preview-file">' + esc(a.name || "File") + '</div><button type="button" class="wa-preview-remove" data-remove="' + i + '" aria-label="Remove">×</button></div>';
      }).join("");
    }

    if (fileInput) {
      fileInput.addEventListener("change", function () {
        var files = Array.prototype.slice.call(fileInput.files || []);
        fileInput.value = "";
        if (!files.length) return;
        Promise.all(files.map(function (f) { return readFileAsDataUrl(f); }))
          .then(function (items) {
            pending = pending.concat(items).slice(0, 4); // keep max 4 attachments per message
            renderPreviews();
            if (status) status.textContent = pending.length + " attachment(s) ready.";
          })
          .catch(function (err) {
            if (status) status.textContent = err.message || "Could not attach file.";
          });
      });
    }

    if (previews) {
      previews.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-remove]");
        if (!btn) return;
        var idx = Number(btn.getAttribute("data-remove"));
        if (!Number.isInteger(idx)) return;
        pending.splice(idx, 1);
        renderPreviews();
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var titleEl = form.querySelector('[name="title"]');
      var messageEl = form.querySelector('[name="message"]');
      var audienceEl = form.querySelector('[name="audience"]');
      var title = (titleEl && titleEl.value || "").trim();
      var message = (messageEl && messageEl.value || "").trim();
      var audience = (audienceEl && audienceEl.value) || "both";
      if (!message && !pending.length) {
        if (status) status.textContent = "Write a message or attach a file.";
        return;
      }
      var items = readAll();
      items.push({
        id: "wa-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        title: title,
        message: message,
        audience: audience,
        section: section(),
        createdAt: new Date().toISOString(),
        from: "admin",
        attachments: pending.slice()
      });
      try {
        writeAll(items);
      } catch (err) {
        if (status) status.textContent = "Could not save (storage full). Use smaller images/files.";
        return;
      }
      form.reset();
      pending = [];
      renderPreviews();
      if (status) status.textContent = "Sent to " + audienceLabel(audience) + ".";
      refresh();
    });

    feed.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-id]");
      if (!btn || !btn.classList.contains("wa-del")) return;
      var id = btn.getAttribute("data-id");
      if (!window.confirm("Delete this message?")) return;
      writeAll(readAll().filter(function (m) { return m.id !== id; }));
      if (status) status.textContent = "Message deleted.";
      refresh();
    });

    // Lightbox for images
    feed.addEventListener("click", function (e) {
      var img = e.target.closest(".wa-attach img");
      if (!img) return;
      window.open(img.src, "_blank");
    });

    refresh();
  }

  function initViewer(root) {
    var feed = root.querySelector("[data-wa-feed]");
    if (!feed) return;
    renderFeed(feed, { admin: false });
    feed.addEventListener("click", function (e) {
      var img = e.target.closest(".wa-attach img");
      if (!img) return;
      window.open(img.src, "_blank");
    });
  }

  window.SAMSBroadcast = { initAdmin: initAdmin, initViewer: initViewer, readAll: readAll };

  document.addEventListener("DOMContentLoaded", function () {
    var adminRoot = document.querySelector("[data-wa-admin]");
    var viewRoot = document.querySelector("[data-wa-viewer]");
    if (adminRoot) initAdmin(adminRoot);
    if (viewRoot) initViewer(viewRoot);
  });
})();
