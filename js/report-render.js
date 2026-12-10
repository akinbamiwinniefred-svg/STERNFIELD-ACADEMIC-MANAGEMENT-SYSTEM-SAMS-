/* Render results exactly like ResultCraft report card (same structure & classes). */
window.SAMSReport = (() => {
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }

  function fmt(n) {
    if (n == null || n === "") return "—";
    const x = Number(n);
    if (Number.isNaN(x)) return esc(n);
    return Number.isInteger(x) ? String(x) : x.toFixed(1);
  }

  function unwrap(item) {
    const payload = (item && (item.payload || item.result || item)) || {};
    return {
      school: payload.school || item.school || {},
      student: payload.student || item.student || {},
      academic: payload.academic || item.academic || {},
      assessment: payload.assessment || item.assessment || {},
      type: item.type || payload.type || "exam"
    };
  }

  function gradeParts(g) {
    if (g == null) return { grade: "—", remark: "" };
    if (typeof g === "object") {
      return { grade: g.grade || "—", remark: g.remark || "" };
    }
    return { grade: String(g), remark: "" };
  }

  function render(item, options) {
    options = options || {};
    const { school, student, academic, assessment, type } = unwrap(item);
    const subjects = academic.subjects || [];
    const skills = assessment.skills || [];
    const isThirdTerm = /third/i.test(String(academic.term || ""));
    const logo =
      school.logoDataUrl ||
      options.logoUrl ||
      "../assets/images/logo.jpeg";
    const photo = student.photoDataUrl
      ? `<img src="${student.photoDataUrl}" alt="Student photograph">`
      : `<span>STUDENT<br>PHOTO</span>`;

    const maxCA = academic.maxCA != null ? academic.maxCA : 40;
    const maxExam = academic.maxExam != null ? academic.maxExam : 60;
    const maxTotal = Number(maxCA) + Number(maxExam) || 100;

    const headExtra = isThirdTerm
      ? "<th>FIRST TERM /100</th><th>SECOND TERM /100</th>"
      : "";
    const colspan = isThirdTerm ? 8 : 6;
    const footCols = isThirdTerm ? 5 : 3;

    let totalScored = 0;
    let totalPossible = 0;
    let avgSum = 0;

    const subjectRows = subjects.length
      ? subjects
          .map(s => {
            const g = gradeParts(s.grade);
            const remark = g.remark || s.remark || "";
            const ca = s.ca != null ? s.ca : s.assessment;
            const exam = s.exam;
            const total = s.total != null ? s.total : s.score;
            const max = s.max != null ? s.max : maxTotal;
            totalScored += Number(total) || 0;
            totalPossible += Number(max) || 0;
            avgSum += s.percent != null ? Number(s.percent) : (max ? ((Number(total) || 0) / max) * 100 : 0);
            const prev = isThirdTerm
              ? `<td>${fmt(s.firstTerm)}</td><td>${fmt(s.secondTerm)}</td>`
              : "";
            return `<tr>
              <td>${esc(s.name || s.subject || "—")}</td>
              <td>${fmt(ca)}</td>
              <td>${fmt(exam)}</td>
              <td><b>${fmt(total)}</b></td>
              ${prev}
              <td><b>${esc(g.grade)}</b></td>
              <td>${esc(remark)}</td>
            </tr>`;
          })
          .join("")
      : `<tr><td colspan="${colspan}">No subject scores in this result.</td></tr>`;

    const average = subjects.length ? avgSum / subjects.length : 0;

    const ratings = ["Excellent", "Very Good", "Good", "Fair", "Poor"];
    const skillRows = (skills.length ? skills : []).map(sk => {
      const name = sk.skill || sk.name || "—";
      const selected = sk.rating || "";
      return `<tr><td>${esc(name)}</td>${ratings
        .map(r => `<td class="${selected === r ? "marked" : ""}">${selected === r ? "✓" : ""}</td>`)
        .join("")}</tr>`;
    }).join("");

    const skillsBlock = skills.length
      ? `<div class="report-subheading">PSYCHOMOTOR &amp; AFFECTIVE DISPOSITION</div>
         <table class="report-table skills-table">
           <thead><tr><th>ASSESSMENT</th><th>EXCELLENT</th><th>VERY GOOD</th><th>GOOD</th><th>FAIR</th><th>POOR</th></tr></thead>
           <tbody>${skillRows}</tbody>
         </table>`
      : `<div class="report-subheading">PSYCHOMOTOR &amp; AFFECTIVE DISPOSITION</div>
         <table class="report-table skills-table">
           <thead><tr><th>ASSESSMENT</th><th>EXCELLENT</th><th>VERY GOOD</th><th>GOOD</th><th>FAIR</th><th>POOR</th></tr></thead>
           <tbody><tr><td colspan="6">No skill ratings recorded.</td></tr></tbody>
         </table>`;

    return `<article class="report" aria-label="Student result report">
      <header class="report-header">
        <img class="crest" src="${logo}" alt="School logo">
        <div class="school-title">
          <h2>${esc(school.name || "STERNFIELD COLLEGE")}</h2>
          <p>${esc(school.motto || "Raising Global Leaders")}</p>
          <small>${esc(school.contact || "")}</small>
        </div>
        <div class="report-photo">${photo}</div>
      </header>
      <div class="report-title">STUDENT ACADEMIC REPORT</div>
      <div class="student-meta">
        <div><span>STUDENT NAME</span><strong>${esc(student.name || "—")}</strong></div>
        <div><span>ADMISSION NO.</span><strong>${esc(student.admissionNumber || "—")}</strong></div>
        <div><span>CLASS</span><strong>${esc(student.classLevel || "—")}</strong></div>
        <div><span>CLASS ARM</span><strong>${esc(student.classArm || "—")}</strong></div>
        <div><span>TERM</span><strong>${esc(academic.term || "—")}</strong></div>
        <div><span>SESSION</span><strong>${esc(academic.session || "—")}</strong></div>
        <div><span>DAYS OPENED</span><strong>${esc(academic.daysOpened != null ? academic.daysOpened : "—")}</strong></div>
        <div><span>DAYS PRESENT</span><strong>${esc(academic.daysPresent != null ? academic.daysPresent : "—")}</strong></div>
      </div>
      <div class="table-title">ACADEMIC PERFORMANCE</div>
      <table class="report-table">
        <thead>
          <tr>
            <th>SUBJECTS</th>
            <th>TEST /${esc(maxCA)}</th>
            <th>EXAM /${esc(maxExam)}</th>
            <th>TOTAL /${esc(maxTotal)}</th>
            ${headExtra}
            <th>GRADE</th>
            <th>REMARK</th>
          </tr>
        </thead>
        <tbody>${subjectRows}</tbody>
        <tfoot>
          <tr>
            <th colspan="${footCols}">TOTAL MARKS OBTAINABLE</th>
            <td>${fmt(totalPossible || subjects.length * maxTotal)}</td>
            <th colspan="2">TOTAL MARKS SCORED: <span>${fmt(totalScored)}</span></th>
          </tr>
          <tr>
            <th colspan="${footCols}">AVERAGE</th>
            <td colspan="3">${subjects.length ? average.toFixed(1) + "%" : "—"}</td>
          </tr>
        </tfoot>
      </table>
      ${skillsBlock}
      <div class="comments-grid">
        <div class="comment-box">
          <span>CLASS TEACHER'S COMMENT</span>
          <p>${esc(assessment.teacherComment || "—")}</p>
          <small>Teacher: <b>${esc(assessment.teacherName || "—")}</b></small>
        </div>
        <div class="comment-box">
          <span>PRINCIPAL'S COMMENT</span>
          <p>${esc(assessment.principalComment || "—")}</p>
          <small>Principal: <b>${esc(assessment.principalName || "—")}</b></small>
        </div>
      </div>
      <div class="report-footer">
        <div><span>SCHOOL CLOSES</span><strong>${esc(assessment.schoolCloses || "—")}</strong></div>
        <div><span>NEXT TERM BEGINS</span><strong>${esc(academic.nextTerm || "—")}</strong></div>
        <div class="promotion">${esc(academic.promotion || "PROMOTION STATUS")}</div>
        <p>${esc(assessment.overallRemark || "")}</p>
      </div>
      <div class="report-bottom">
        <span>Sternfield Academic Management System</span>
        <span>${esc(String(type).toUpperCase())} RESULT</span>
      </div>
    </article>`;
  }

  return { render, unwrap, esc };
})();
