/* SAMS shared service layer. Set window.SAMS_CONFIG.API_BASE_URL when backend is deployed.
   Local calendar / attendance storage is a temporary single-browser preview only, not a shared database. */
window.SAMS = (() => {
  const base = window.SAMS_CONFIG?.API_BASE_URL || "";
  // Browser-only preview must be deliberately enabled; never silently replace
  // failed production API calls with localStorage data.
  const localPreview = window.SAMS_CONFIG?.LOCAL_PREVIEW === true;
  const previewRequired = () => {
    if (!localPreview) throw new Error("SAMS backend is not configured. Connect the API or explicitly enable LOCAL_PREVIEW for a demo.");
  };

  function toLocalDateKey(value) {
    if (!value) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }


  async function request(path, options = {}) {
    if (!base) throw new Error("Backend is not configured.");
    const response = await fetch(base + path, {
      method: options.method || "GET",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
  }

  // ---- Calendar (local fallback) ----
  const activeSection = (() => { try { return localStorage.getItem("sams.activeSection") || "college"; } catch { return "college"; } })();
  const localKey = `sams.calendar.events.${activeSection}.v1`;
  function localEvents() {
    try { return JSON.parse(localStorage.getItem(localKey) || "[]"); } catch { return []; }
  }
  function saveLocal(events) {
    localStorage.setItem(localKey, JSON.stringify(events));
  }
  async function getCalendar() {
    try {
      const d = await request("/api/calendar");
      return d.events || d || [];
    } catch (e) {
      if (base || !localPreview) throw e;
      return localEvents();
    }
  }
  async function createEvent(event) {
    try {
      return await request("/api/admin/calendar", { method: "POST", body: event });
    } catch (e) {
      if (base || !localPreview) throw e;
      const all = localEvents();
      const item = { ...event, id: crypto.randomUUID?.() || String(Date.now()), createdAt: new Date().toISOString() };
      all.push(item);
      saveLocal(all);
      return item;
    }
  }
  async function updateEvent(id, event) {
    try {
      return await request(`/api/admin/calendar/${encodeURIComponent(id)}`, { method: "PUT", body: event });
    } catch (e) {
      if (base || !localPreview) throw e;
      const all = localEvents().map(x => x.id === id ? { ...x, ...event } : x);
      saveLocal(all);
      return all.find(x => x.id === id);
    }
  }
  async function deleteEvent(id) {
    try {
      return await request(`/api/admin/calendar/${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch (e) {
      if (base || !localPreview) throw e;
      saveLocal(localEvents().filter(x => x.id !== id));
      return true;
    }
  }


  const RESULT_KEY = `sams.results.workflow.${activeSection}.v1`;
  function readLocalResults() {
    try { const value = JSON.parse(localStorage.getItem(RESULT_KEY) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; }
  }
  function saveLocalResults(rows) { localStorage.setItem(RESULT_KEY, JSON.stringify(rows)); }
  async function submitTestResult(payload) {
    if (base) return request("/api/teacher/test-results", { method: "POST", body: payload });
    previewRequired();
    if (!payload?.student?.name || !payload?.student?.admissionNumber || !payload?.academic?.subjects?.length) {
      throw new Error("Student name, admission number and at least one subject are required.");
    }
    const rows = readLocalResults();
    const id = crypto.randomUUID?.() || `sams-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
    rows.push({ id, type: "test", payload, student: payload.student, academic: payload.academic, assessment: payload.assessment || {}, status: "pending_review", submittedAt: payload.workflow?.submittedAt || new Date().toISOString() });
    saveLocalResults(rows);
    return { id, reference: id, status: "pending_review", source: "local" };
  }

  // ---- Attendance (local fallback from teacher submissions) ----
  const CLASS_ATT_KEY = `sams.class.attendance.${activeSection}.v1`;
  const SUBJECT_ATT_KEY = `sams.subject.attendance.${activeSection}.v1`;

  function readLocalClassAttendance() {
    try { return JSON.parse(localStorage.getItem(CLASS_ATT_KEY) || "[]"); } catch { return []; }
  }
  function readLocalSubjectAttendance() {
    try { return JSON.parse(localStorage.getItem(SUBJECT_ATT_KEY) || "[]"); } catch { return []; }
  }

  /**
   * Aggregate class attendance for a given date (YYYY-MM-DD).
   * Whole-school totals come from CLASS attendance only.
   */
  function localAttendanceSummary(date) {
    const all = readLocalClassAttendance();
    const availableDates = [...new Set(all.map(s => s.date).filter(Boolean))].sort().reverse();
    const target = date || toLocalDateKey(new Date());
    const submissions = all.filter(s => s.date === target && (s.records || []).some(r => r.status));
    const records = [];
    let present = 0, absent = 0, late = 0, excused = 0, totalStudents = 0;

    submissions.forEach(sub => {
      totalStudents += Number(sub.summary?.onRoll ?? (sub.records || []).length);
      (sub.records || []).forEach(r => {
        const status = (r.status || "").toUpperCase();
        if (status === "P") present++;
        else if (status === "A") absent++;
        else if (status === "L") late++;
        else if (status === "E") excused++;
        if (!status) return;
        records.push({
          studentName: r.name,
          admissionNo: r.admissionNumber,
          className: sub.class,
          arm: sub.arm,
          status: status,
          date: sub.date,
          remark: r.remark || "",
          officer: sub.officer || "",
          teacherName: sub.teacherName || sub.officer || "",
          comments: sub.comments || "",
          source: "class"
        });
      });
    });

    return {
      present,
      absent,
      late,
      excused,
      recordsCount: records.length,
      totalStudents,
      onRoll: totalStudents,
      records,
      submissionsCount: submissions.length,
      availableDates,
      source: "local"
    };
  }

  function localSubjectAttendanceForDate(date) {
    const submissions = readLocalSubjectAttendance().filter(s => s.date === date);
    const records = [];
    let totalStudents = 0;
    submissions.forEach(sub => {
      totalStudents += Number(sub.summary?.onRoll ?? (sub.records || []).length);
      (sub.records || []).forEach(r => {
        records.push({
          studentName: r.name,
          admissionNo: r.admissionNumber,
          className: sub.class,
          arm: sub.arm,
          subject: sub.subject,
          period: sub.period,
          status: (r.status || "").toUpperCase(),
          date: sub.date,
          remark: r.remark || "",
          officer: sub.officer || "",
          source: "subject"
        });
      });
    });
    return { records, submissionsCount: submissions.length, source: "local" };
  }


  async function submitClassAttendance(payload) {
    // A term register is converted into one daily submission per school date.
    // This keeps the existing Admin summary endpoint and local demo format compatible.
    const daily = payload.type === "class-term-register"
      ? (payload.dates || []).map(date => ({
          type: "class",
          class: payload.class,
          arm: payload.arm,
          term: payload.term,
          session: payload.session,
          date,
          officer: payload.teacherName || payload.officer || "",
          teacherName: payload.teacherName || "",
          comments: payload.comments || "",
          records: (payload.records || []).map(r => ({
            studentId: r.studentId,
            name: r.name,
            admissionNumber: r.admissionNumber,
            sex: r.sex,
            status: (r.marks || {})[date] || "",
            remark: r.remark || ""
          })).filter(r => r.status),
          summary: {
            present: (payload.records || []).filter(r => (r.marks || {})[date] === "P").length,
            absent: (payload.records || []).filter(r => (r.marks || {})[date] === "A").length,
            late: (payload.records || []).filter(r => (r.marks || {})[date] === "L").length,
            excused: (payload.records || []).filter(r => (r.marks || {})[date] === "E").length,
            onRoll: (payload.records || []).length
          },
          submittedAt: new Date().toISOString()
        }))
      : [payload];

    if (base) {
      // One all-or-nothing request: a register is never saved half-way.
      return request("/api/attendance/class/bulk", { method: "POST", body: { items: daily } });
    }
    previewRequired();

    const all = readLocalClassAttendance();
    const submittedOn = toLocalDateKey(new Date());
    daily.forEach(item => {
      item.submittedOn = submittedOn;
      item.submittedAt = item.submittedAt || new Date().toISOString();
      const index = all.findIndex(x => x.date === item.date && x.class === item.class && x.arm === item.arm);
      if (index >= 0) all[index] = { ...all[index], ...item };
      else all.push(item);
    });
    saveLocalClassAttendance(all);
    return { saved: daily.length, source: "local", submittedOn, dates: daily.map(d => d.date) };
  }

  function saveLocalClassAttendance(items) {
    localStorage.setItem(CLASS_ATT_KEY, JSON.stringify(items));
  }

  async function getAttendanceSummary(date) {
    try {
      return await request(`/api/admin/attendance/summary${date ? "?date=" + encodeURIComponent(date) : ""}`);
    } catch (e) {
      if (base || !localPreview) throw e;
      // Demo / offline mode: read what class teachers submitted into localStorage
      return localAttendanceSummary(date || toLocalDateKey(new Date()));
    }
  }

  function localSubjectRegisterSummary(date) {
    // Subject registers cover 11 weeks but do not contain real calendar dates. Admin filters
    // them by the date they were submitted, without inventing dates for individual marks.
    const submissions = (() => { try { return JSON.parse(localStorage.getItem(`sams.subject.attendance.submissions.${activeSection}.v3`) || "[]"); } catch { return []; } })();
    const target = date || toLocalDateKey(new Date());
    const availableDates = [...new Set(submissions.map(sub => toLocalDateKey(sub.submittedAt)).filter(Boolean))].sort().reverse();
    const selected = submissions.filter(sub => toLocalDateKey(sub.submittedAt) === target);
    const records = [];
    selected.forEach(sub => (sub.records || []).forEach(student => {
      const counts = { present: 0, absent: 0, late: 0, excused: 0 };
      (student.attendance || []).forEach(week => (week || []).forEach(mark => {
        if (mark === "P") counts.present++;
        else if (mark === "A") counts.absent++;
        else if (mark === "L") counts.late++;
        else if (mark === "E") counts.excused++;
      }));
      records.push({ studentName: student.name, admissionNo: student.adm, className: sub.class, arm: sub.arm,
        subject: sub.subject, session: sub.session, date: target, ...counts, markedDays: Object.values(counts).reduce((a,b)=>a+b,0), source: "local-register" });
    }));
    return { records, submissionsCount: selected.length, availableDates, source: "local-register" };
  }
  async function submitSubjectRegister(payload) {
    if (base) return request("/api/attendance/subject-register", { method: "POST", body: payload });
    previewRequired();
    const all = (() => { try { return JSON.parse(localStorage.getItem(`sams.subject.attendance.submissions.${activeSection}.v3`) || "[]"); } catch { return []; } })();
    payload.submittedAt = payload.submittedAt || new Date().toISOString();
    payload.submittedOn = toLocalDateKey(payload.submittedAt);
    const identity = [payload.subject, payload.class, payload.arm, payload.session].join("|");
    const index = all.findIndex(item => [item.subject, item.class, item.arm, item.session].join("|") === identity);
    if (index >= 0) all[index] = payload; else all.push(payload);
    localStorage.setItem(`sams.subject.attendance.submissions.${activeSection}.v3`, JSON.stringify(all));
    return { saved: true, source: "local", submittedOn: payload.submittedOn };
  }
  async function getSubjectAttendanceSummary(date) {
    if (base) return request(`/api/admin/attendance/subject-registers${date ? "?submittedDate=" + encodeURIComponent(date) : ""}`);
    previewRequired();
    return localSubjectRegisterSummary(date);
  }

  /** Student portal: only published results are returned in local preview mode. */
  async function lookupStudentResults(admissionNumber) {
    if (base) return request("/api/student/results?admissionNumber=" + encodeURIComponent(admissionNumber));
    previewRequired();
    const normalized = String(admissionNumber || "").trim().toLowerCase();
    return { items: readLocalResults().filter(item => item.status === "published" &&
      String(item.student?.admissionNumber || "").trim().toLowerCase() === normalized), source: "local" };
  }

  return {
    request,
    getCalendar,
    createEvent,
    updateEvent,
    deleteEvent,
    submitTestResult,
    submitClassAttendance,
    getAttendanceSummary,
    getSubjectAttendanceSummary,
    submitSubjectRegister,
    lookupStudentResults,
    backendConfigured: !!base,
    localPreviewEnabled: localPreview
  };
})();
