document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);
  const CLASS_KEY = "sams.class.attendance.v1";

  let all = [];          // every class register-day loaded (local or backend)
  let openSub = null;    // register opened in the detail panel
  let statusFilter = "ALL";      // detail panel status filter
  let studentStatus = "ALL";     // school-wide student list status filter
  let lastRows = [];
  let backendDates = [];   // dates that have attendance on the server     // registers currently shown (after filters)

  function safe(s) {
    return String(s ?? "").replace(/[&<>"']/g, c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }
  function readAll() {
    try {
      const rows = JSON.parse(localStorage.getItem(CLASS_KEY) || "[]");
      return Array.isArray(rows) ? rows : [];
    } catch (e) { return []; }
  }
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function prettyDate(key) {
    const d = new Date(key + "T12:00:00");
    return Number.isNaN(d.getTime()) ? key : d.toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "short", year: "numeric" });
  }
  function hasMarks(sub) { return (sub.records || []).some(r => (r.status || "").trim()); }
  function marked(sub) { return (sub.records || []).filter(r => (r.status || "").trim()); }
  function count(records, code) { return records.filter(r => (r.status || "").toUpperCase() === code).length; }

  // Backend returns a flat list of student records. Group them back into one register per class/arm/date.
  function groupBackendRecords(records) {
    const map = new Map();
    (records || []).forEach(r => {
      const key = [r.className, r.arm, r.date].join("|");
      if (!map.has(key)) {
        map.set(key, {
          class: r.className, arm: r.arm, date: r.date,
          teacherName: r.teacherName || r.officer || "", officer: r.officer || "",
          session: r.session || "", term: r.term || "", records: []
        });
      }
      map.get(key).records.push({
        name: r.studentName, admissionNumber: r.admissionNo, sex: r.sex || "",
        status: r.status, remark: r.remark || ""
      });
    });
    return [...map.values()];
  }
  async function loadAll() {
    if (window.SAMS && window.SAMS.backendConfigured) {
      const data = await window.SAMS.getAttendanceSummary($("filterDate").value || todayKey());
      backendDates = Array.isArray(data.availableDates) ? data.availableDates : [];
      return groupBackendRecords(data.records);
    }
    return readAll();
  }

  function norm(s) { return String(s || "").replace(/\s+/g, "").toUpperCase(); }
  function statusBadge(status) {
    const s = (status || "").toUpperCase();
    const map = {
      P: { label: "Present", cls: "badge-p" }, A: { label: "Absent", cls: "badge-a" },
      L: { label: "Late", cls: "badge-l" }, E: { label: "Excused", cls: "badge-e" }
    };
    const m = map[s] || { label: s || "—", cls: "" };
    return `<span class="att-badge ${m.cls}">${safe(m.label)}</span>`;
  }
  function sexLabel(sex) {
    const s = String(sex || "").toUpperCase();
    if (s === "M" || s === "MALE") return "Male";
    if (s === "F" || s === "FEMALE") return "Female";
    return sex || "—";
  }

  function filtered() {
    const cls = $("filterClass").value;
    const arm = $("filterArm").value;
    const date = $("filterDate").value;
    const teacher = ($("filterTeacher").value || "").trim().toLowerCase();
    const q = ($("filterSearch").value || "").trim().toLowerCase();
    return all
      .filter(hasMarks)                                   // hide days nobody marked
      .filter(s => !cls || norm(s.class) === norm(cls))
      .filter(s => !arm || norm(s.arm) === norm(arm))
      .filter(s => !date || String(s.date || "") === date)
      .filter(s => !teacher || `${s.teacherName || ""} ${s.officer || ""}`.toLowerCase().includes(teacher))
      .filter(s => !q || [s.class, s.arm, s.date, s.session, s.term, s.teacherName, s.officer].join(" ").toLowerCase().includes(q))
      .sort((a, b) => (norm(a.class) + norm(a.arm)).localeCompare(norm(b.class) + norm(b.arm)));
  }

  // Pick a sensible default date: today if anything was marked, otherwise the latest date that has marks.
  function pickDefaultDate() {
    const today = todayKey();
    const dates = (window.SAMS && window.SAMS.backendConfigured)
      ? [...backendDates].sort()
      : [...new Set(all.filter(hasMarks).map(s => s.date).filter(Boolean))].sort();
    if (!dates.length || dates.includes(today)) return { date: today, note: "" };
    const latest = dates[dates.length - 1];
    return { date: latest, note: "No attendance has been marked today, so the latest day with attendance is shown." };
  }

  function renderSummary(rows) {
    const recs = rows.flatMap(marked);
    const p = count(recs, "P"), a = count(recs, "A"), l = count(recs, "L"), e = count(recs, "E");
    $("sumPresent").textContent = p;
    $("sumAbsent").textContent = a;
    $("sumLate").textContent = l;
    $("sumExcused").textContent = e;
    $("sumClasses").textContent = rows.length;

    const host = $("classBreakdown");
    if (!rows.length) { host.innerHTML = '<div class="empty">No class has marked attendance for these filters.</div>'; return; }
    host.innerHTML = `<div style="overflow:auto"><table class="att-table"><thead><tr>
      <th>Class</th><th>Arm</th><th>Class teacher</th><th>Present</th><th>Absent</th><th>Late</th><th>Excused</th><th>Marked</th><th></th>
    </tr></thead><tbody>${rows.map((sub, i) => {
      const r = marked(sub);
      return `<tr><td>${safe(sub.class || "—")}</td><td>${safe(sub.arm || "—")}</td>
        <td>${safe(sub.teacherName || sub.officer || "—")}</td>
        <td>${count(r, "P")}</td><td>${count(r, "A")}</td><td>${count(r, "L")}</td><td>${count(r, "E")}</td><td>${r.length}</td>
        <td><button type="button" class="btn btn-secondary" data-open="${i}">View register</button></td></tr>`;
    }).join("")}</tbody></table></div>`;
    host.querySelectorAll("[data-open]").forEach(btn =>
      btn.addEventListener("click", () => openDetail(lastRows[Number(btn.getAttribute("data-open"))])));
  }

  function renderStudents(rows) {
    const q = ($("studentSearch").value || "").trim().toLowerCase();
    let list = rows.flatMap(sub => marked(sub).map(r => ({
      name: r.name, adm: r.admissionNumber, sex: r.sex, status: (r.status || "").toUpperCase(),
      remark: r.remark, cls: sub.class, arm: sub.arm, teacher: sub.teacherName || sub.officer || ""
    })));
    const totals = { ALL: list.length };
    ["P", "A", "L", "E"].forEach(c => totals[c] = list.filter(x => x.status === c).length);
    document.querySelectorAll("[data-sfilter]").forEach(b => {
      const code = b.getAttribute("data-sfilter");
      b.classList.toggle("active", code === studentStatus);
      b.querySelector("span").textContent = totals[code];
    });
    if (studentStatus !== "ALL") list = list.filter(x => x.status === studentStatus);
    if (q) list = list.filter(x => `${x.name || ""} ${x.adm || ""} ${x.cls || ""} ${x.arm || ""}`.toLowerCase().includes(q));
    list.sort((a, b) =>
      (norm(a.cls) + norm(a.arm)).localeCompare(norm(b.cls) + norm(b.arm)) || String(a.name || "").localeCompare(String(b.name || "")));

    const host = $("studentRows");
    if (!list.length) { host.innerHTML = '<div class="empty">No students match this status / search.</div>'; return; }
    host.innerHTML = `<div style="overflow:auto"><table class="att-table"><thead><tr>
      <th>Student</th><th>Admission No.</th><th>Class</th><th>Arm</th><th>Status</th><th>Remark</th><th>Class teacher</th>
    </tr></thead><tbody>${list.map(x => `<tr>
      <td>${safe(x.name)}</td><td>${safe(x.adm || "—")}</td><td>${safe(x.cls || "—")}</td><td>${safe(x.arm || "—")}</td>
      <td>${statusBadge(x.status)}</td><td>${safe(x.remark || "—")}</td><td>${safe(x.teacher || "—")}</td></tr>`).join("")}</tbody></table></div>`;
  }

  async function renderList() {
    const host = $("classSubmissionList");
    const status = $("pageStatus");
    try { all = await loadAll(); }
    catch (e) {
      all = [];
      host.innerHTML = '<div class="empty">Could not load class attendance.</div>';
      status.textContent = "Error: " + (e.message || e);
      status.className = "status-note error";
      return;
    }
    let defaultNote = "";
    if (!$("filterDate").value) {
      const d = pickDefaultDate();
      $("filterDate").value = d.date;
      defaultNote = d.note;
      if (window.SAMS && window.SAMS.backendConfigured) { try { all = await loadAll(); } catch (e) {} }
    }
    const rows = filtered();
    lastRows = rows;
    const live = window.SAMS && window.SAMS.backendConfigured;

    renderSummary(rows);
    renderStudents(rows);

    if (!rows.length) {
      host.innerHTML = '<div class="empty">' + (all.some(hasMarks)
        ? "No class has marked attendance for this date / filter."
        : (live ? "No class attendance has been submitted for this date yet."
                : "No class attendance has been submitted on this browser yet. Class Teachers submit from Mark Class Attendance.")) + "</div>";
      status.textContent = defaultNote || "No matching class registers.";
      status.className = "status-note";
      return;
    }

    host.innerHTML = rows.map((sub, index) => {
      const r = marked(sub);
      return `<div class="sub-card">
        <h4>${safe(sub.class || "Class")} ${safe(sub.arm || "")} · ${safe(sub.date || "—")}</h4>
        <p><strong>Class teacher:</strong> ${safe(sub.teacherName || sub.officer || "—")}</p>
        <p><strong>Marked:</strong> ${r.length} · Present ${count(r, "P")} · Absent ${count(r, "A")} · Late ${count(r, "L")} · Excused ${count(r, "E")}</p>
        <p><strong>Session / Term:</strong> ${safe(sub.session || "—")} · ${safe(sub.term || "—")}</p>
        <button type="button" class="btn" data-open-card="${index}">Open · view students</button>
      </div>`;
    }).join("");
    host.querySelectorAll("[data-open-card]").forEach(btn =>
      btn.addEventListener("click", () => openDetail(rows[Number(btn.getAttribute("data-open-card"))])));

    status.textContent = (defaultNote ? defaultNote + " " : "") + rows.length + " class register(s) for " + prettyDate($("filterDate").value) + ".";
    status.className = "status-note success";
  }

  function openDetail(sub) {
    openSub = sub;
    statusFilter = "ALL";
    document.querySelectorAll("[data-status]").forEach(b => b.classList.toggle("active", b.getAttribute("data-status") === "ALL"));
    $("detailSearch").value = "";
    $("detailTitle").textContent =
      `Class ${sub.class || ""} ${sub.arm || ""} · ${sub.date || ""} · Teacher: ${sub.teacherName || sub.officer || "—"}`;
    renderDetail();
    $("listPanel").classList.add("hidden");
    $("detailPanel").classList.remove("hidden");
  }

  function renderDetail() {
    if (!openSub) return;
    let records = marked(openSub);
    $("adminPresent").textContent = count(records, "P");
    $("adminAbsent").textContent = count(records, "A");
    $("adminLate").textContent = count(records, "L");
    $("adminExcused").textContent = count(records, "E");
    if (statusFilter !== "ALL") records = records.filter(r => (r.status || "").toUpperCase() === statusFilter);
    const q = ($("detailSearch").value || "").trim().toLowerCase();
    if (q) records = records.filter(r => `${r.name || ""} ${r.admissionNumber || ""} ${r.sex || ""}`.toLowerCase().includes(q));
    $("adminRecords").textContent = records.length;
    if (!records.length) { $("detailRows").innerHTML = '<div class="empty">No students match this status / search.</div>'; return; }
    $("detailRows").innerHTML = `<div style="overflow:auto"><table class="att-table">
      <thead><tr><th>Student</th><th>Admission No.</th><th>Sex</th><th>Class</th><th>Arm</th><th>Status</th><th>Remark</th></tr></thead>
      <tbody>${records.map(r => `<tr>
        <td>${safe(r.name)}</td><td>${safe(r.admissionNumber || "—")}</td><td>${safe(sexLabel(r.sex))}</td>
        <td>${safe(openSub.class || "—")}</td><td>${safe(openSub.arm || "—")}</td>
        <td>${statusBadge(r.status)}</td><td>${safe(r.remark || "—")}</td></tr>`).join("")}</tbody></table></div>`;
  }

  $("backToList").addEventListener("click", () => {
    openSub = null;
    $("detailPanel").classList.add("hidden");
    $("listPanel").classList.remove("hidden");
  });
  document.querySelectorAll("[data-status]").forEach(btn => btn.addEventListener("click", () => {
    statusFilter = btn.getAttribute("data-status");
    document.querySelectorAll("[data-status]").forEach(b => b.classList.toggle("active", b === btn));
    renderDetail();
  }));
  document.querySelectorAll("[data-sfilter]").forEach(btn => btn.addEventListener("click", () => {
    studentStatus = btn.getAttribute("data-sfilter");
    renderStudents(lastRows);
  }));
  $("studentSearch").addEventListener("input", () => renderStudents(lastRows));
  $("detailSearch").addEventListener("input", renderDetail);
  $("filterApply").addEventListener("click", renderList);
  $("filterClear").addEventListener("click", () => {
    ["filterClass", "filterArm", "filterDate", "filterTeacher", "filterSearch"].forEach(id => $(id).value = "");
    renderList();
  });
  ["filterClass", "filterArm", "filterDate"].forEach(id => $(id).addEventListener("change", renderList));
  ["filterTeacher", "filterSearch"].forEach(id => $(id).addEventListener("input", renderList));

  // Stay up to date: when a class teacher submits (same browser) or every 30 seconds (backend).
  window.addEventListener("storage", e => { if (e.key === CLASS_KEY) { if (!openSub) renderList(); } });
  setInterval(() => { if (!openSub && !document.hidden) renderList(); }, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !openSub) renderList(); });

  renderList();
});
