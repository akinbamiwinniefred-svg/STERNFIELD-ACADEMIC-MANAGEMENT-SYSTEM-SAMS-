(function () {
  "use strict";
  var body = document.body;
  var section = body.getAttribute("data-sams-section") || "college";
  var key = "sams.announcements." + section;
  var list = document.getElementById("broadcastList");
  var empty = document.getElementById("broadcastEmpty");
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];
    });
  }
  function read() {
    try {
      var data = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(data) ? data : [];
    } catch (_) { return []; }
  }
  function render() {
    if (!list) return;
    var items = read();
    list.innerHTML = items.map(function (item) {
      var date = item.createdAt ? new Date(item.createdAt).toLocaleString() : "";
      var priority = item.priority || item.urgency || "normal";
      return '<article class="panel" style="margin:12px 0"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><h3 style="margin:0">' +
        esc(item.title || "School announcement") + '</h3><small>' + esc(date) + '</small></div><p>' +
        esc(item.message || "") + '</p><small class="pill">' + esc(priority) + '</small></article>';
    }).join("");
    if (empty) empty.hidden = items.length > 0;
  }
  window.addEventListener("storage", function (event) {
    if (event.key === key) render();
  });
  render();
})();
