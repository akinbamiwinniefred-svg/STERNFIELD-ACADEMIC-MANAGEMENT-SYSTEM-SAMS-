/* SAMS API adapter. Uses the real API when configured; otherwise provides a same-browser demo workflow. */
window.SAMSApi = (() => {
  const API_BASE_URL = window.SAMS_CONFIG?.API_BASE_URL || "";
  const activeSection = (() => { try { return localStorage.getItem("sams.activeSection") || "college"; } catch { return "college"; } })();
  const STORE_KEY = `sams.results.workflow.${activeSection}.v1`;
  const read = () => { try { const value = JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } };
  const write = rows => localStorage.setItem(STORE_KEY, JSON.stringify(rows));
  const makeId = () => (window.crypto?.randomUUID ? crypto.randomUUID() : `sams-${Date.now()}-${Math.random().toString(36).slice(2,9)}`);
  const resultType = path => path.includes("test-results") ? "test" : "exam";
  function localRequest(path, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const url = new URL(path, location.origin);
    const type = resultType(url.pathname);
    let rows = read();
    if ((method === "POST" && /^\/api\/teacher\/(test-)?results$/.test(url.pathname)) ||
        (method === "PUT" && /^\/api\/teacher\/(test-)?results\/[^/]+$/.test(url.pathname))) {
      const payload = options.body || {};
      if (!payload.student?.admissionNumber || !payload.student?.name || !payload.academic?.subjects?.length) {
        throw new Error("Student name, admission number and at least one subject are required.");
      }
      const pathId = url.pathname.match(/^\/api\/teacher\/(?:test-)?results\/([^/]+)$/)?.[1];
      const editId = payload.workflow?.editingDraftId || (pathId ? decodeURIComponent(pathId) : null);
      if (editId) {
        const item = rows.find(row => String(row.id) === String(editId));
        if (!item) throw new Error("The result draft could not be found. Refresh your drafts and try again.");
        item.type = type;
        item.payload = payload;
        item.student = payload.student;
        item.academic = payload.academic;
        item.assessment = payload.assessment || {};
        item.status = "pending_review";
        item.reviewNote = "";
        item.notification = { type: "resubmitted", message: "Your corrected result has been sent to Admin for review again.", createdAt: new Date().toISOString(), read: false };
        item.submittedAt = new Date().toISOString();
        item.reviewedAt = null;
        write(rows);
        return { id: item.id, reference: item.id, status: item.status, source: "local", updated: true };
      }
      const item = { id: makeId(), type, payload, student: payload.student, academic: payload.academic, assessment: payload.assessment || {}, status: "pending_review", submittedAt: payload.workflow?.submittedAt || new Date().toISOString() };
      rows.push(item); write(rows); return { id: item.id, reference: item.id, status: item.status, source: "local" };
    }
    const match = url.pathname.match(/^\/api\/admin\/(test-)?results\/([^/]+)\/(review|publish)$/);
    if (match && method === "POST") {
      const id = decodeURIComponent(match[2]);
      const action = match[3];
      const item = rows.find(row => row.id === id && row.type === type);
      if (!item) throw new Error("Result not found. Refresh the page and try again.");
      const body = options.body || {};
      if (action === "review") {
        if (body.decision === "approve") {
          item.status = "approved";
          item.notification = { type: "approved", message: "Admin approved your result. It is ready for publishing.", createdAt: new Date().toISOString(), read: false };
        } else if (body.decision === "reject") {
          item.status = "returned";
          item.reviewNote = body.note || "";
          item.notification = { type: "rejected", message: "Admin rejected your result and returned it to you.", createdAt: new Date().toISOString(), read: false };
        } else throw new Error("Choose approve or reject.");
        item.reviewedAt = new Date().toISOString();
      } else {
        if (item.status !== "approved") throw new Error("Only approved results can be published.");
        item.status = "published";
        item.publishedAt = new Date().toISOString();
        item.notification = { type: "published", message: "Admin approved and published your result.", createdAt: new Date().toISOString(), read: false };
      }
      write(rows); return { item, source: "local" };
    }
    if (method === "GET" && /^\/api\/admin\/(test-)?results$/.test(url.pathname)) {
      const status = url.searchParams.get("status");
      return { items: rows.filter(row => row.type === type && row.status === status), source: "local" };
    }
    throw new Error("This action is not available in local preview mode.");
  }
  async function request(path, options = {}) {
    if (!API_BASE_URL) {
      if (window.SAMS_CONFIG?.LOCAL_PREVIEW !== true) {
        throw new Error("SAMS backend is not configured. Connect the API or explicitly enable LOCAL_PREVIEW for a demo.");
      }
      return localRequest(path, options);
    }
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || "GET", credentials: "include",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status}).`);
    return data;
  }
  async function getTeacherResults() {
    if (API_BASE_URL) {
      return request("/api/teacher/results/history");
    }
    return { items: read().slice().sort((a, b) =>
      String(b.submittedAt || "").localeCompare(String(a.submittedAt || ""))), source: "local" };
  }

  return { request, getTeacherResults, backendConfigured: !!API_BASE_URL };
})();
