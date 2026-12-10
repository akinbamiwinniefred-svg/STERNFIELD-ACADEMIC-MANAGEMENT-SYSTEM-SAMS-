(() => {
  "use strict";
  const examHost = document.getElementById("examDraftList");
  const testHost = document.getElementById("testDraftList");
  const notice = document.getElementById("draftNotice");
  if (!examHost || !testHost || !window.SAMSApi) return;

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const statusInfo = status => {
    const map = {
      pending_review: ["Waiting for Admin", "draft-pending"],
      pending_admin_review: ["Waiting for Admin", "draft-pending"],
      approved: ["Approved by Admin", "draft-approved"],
      returned: ["Rejected by Admin", "draft-rejected"],
      rejected: ["Rejected by Admin", "draft-rejected"],
      rejected_by_admin: ["Rejected by Admin", "draft-rejected"],
      needs_revision: ["Returned for Correction", "draft-rejected"],
      published: ["Published to Students", "draft-published"]
    };
    return map[status] || [String(status || "Saved").replaceAll("_", " "), "draft-pending"];
  };
  const dateText = value => {
    if (!value) return "Date not available";
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
  };
  function editUrlFor(item, type) {
    const isTest = (item.type || type || "exam") === "test";
    // Open the actual generator (ResultCraft) with the draft id so teacher can see & edit the full result
    if (isTest) return "test-resultcraft/index.html" + (item.id ? ("?draft=" + encodeURIComponent(item.id)) : "");
    return "resultcraft/index.html" + (item.id ? ("?draft=" + encodeURIComponent(item.id)) : "");
  }
  function renderGroup(host, items, type) {
    const selected = items.filter(item => (item.type || "exam") === type);
    if (!selected.length) {
      host.innerHTML = '<p class="draft-empty">No ' + (type === "test" ? "test" : "examination") + ' results have been submitted yet.</p>';
      return;
    }
    host.innerHTML = selected.map(item => {
      const student = item.student || item.payload?.student || {};
      const academic = item.academic || item.payload?.academic || {};
      const info = statusInfo(item.status);
      const updated = item.reviewedAt || item.publishedAt;
      const canReedit = ["returned", "rejected", "rejected_by_admin", "needs_revision", "pending_review", "pending_admin_review"].includes(String(item.status || "").toLowerCase());
      let message = "Submitted to Admin. Waiting for review.";
      if (item.notification?.message) message = "Notification: " + item.notification.message;
      else {
        if (item.status === "approved") message = "Notification: Admin approved this result. It is ready for publishing.";
        if (["returned", "rejected", "rejected_by_admin", "needs_revision"].includes(String(item.status || "").toLowerCase())) message = "Notification: Admin returned this result for correction. Click the card to reopen the complete report, edit it and resubmit.";
        if (item.status === "published") message = "Notification: Admin approved and published this result.";
      }
      const href = canReedit ? editUrlFor(item, type) : "";
      const cardOpen = href
        ? '<a class="draft-card draft-card-link" href="' + esc(href) + '" title="Open this result to re-edit">'
        : '<article class="draft-card">';
      const cardClose = href ? '</a>' : '</article>';
      return cardOpen +
        '<div class="draft-card-top"><div><h3>' + esc(student.name || "Unnamed student") + '</h3>' +
        '<p>' + esc(student.admissionNumber || "No admission number") + ' · ' +
        esc([student.classLevel, student.classArm].filter(Boolean).join(" ")) + '</p></div>' +
        '<span class="draft-status ' + info[1] + '">' + esc(info[0]) + '</span></div>' +
        '<p class="draft-meta">' + esc(academic.session || "Session not set") + ' · ' +
        esc(academic.term || "Term not set") + ' · Submitted ' + esc(dateText(item.submittedAt)) + '</p>' +
        '<p class="draft-message">' + esc(message) + '</p>' +
        (["returned", "rejected", "rejected_by_admin", "needs_revision"].includes(String(item.status || "").toLowerCase()) && item.reviewNote
          ? '<p class="draft-reason"><strong>Admin&#39;s reason:</strong> ' + esc(item.reviewNote) + '</p>' : '') +
        (updated ? '<small class="draft-meta">Last updated: ' + esc(dateText(updated)) + '</small>' : '') +
        (canReedit ? '<p class="draft-action">Click to re-edit →</p>' : '') +
        cardClose;
    }).join("");
  }
  async function refresh() {
    try {
      const result = await window.SAMSApi.getTeacherResults();
      const items = result.items || [];
      renderGroup(examHost, items, "exam");
      renderGroup(testHost, items, "test");
      const notifications = items.filter(item => ["approved", "returned", "rejected", "published"].includes(item.status)).length;
      notice.textContent = notifications
        ? notifications + " result update(s) from Admin. Check the status cards below."
        : "Your submitted examination and test results will appear here.";
      notice.className = "draft-notice";
    } catch (error) {
      notice.textContent = "Could not load result drafts: " + (error.message || error);
      notice.className = "draft-notice draft-error";
    }
  }
  window.addEventListener("storage", event => {
    if (!event.key || event.key.indexOf("sams.results.workflow.") === 0) refresh();
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  window.setInterval(() => { if (!document.hidden) refresh(); }, 5000);
  refresh();
})();