const $ = (id) => document.getElementById(id);

const activeSection = (function(){ try { return localStorage.getItem("sams.activeSection") || "college"; } catch(e) { return "college"; } })();
const sectionSubjects = {
  preschool: ["Language and Communication", "Early Numeracy", "Creative Arts", "Physical Development", "Personal and Social Development", "Understanding the World", "Practical Life Skills"],
  "lower-primary": ["English Studies", "Mathematics", "Basic Science", "Social Studies", "Civic Education", "Computer Studies", "Religious Studies", "Creative Arts", "Physical and Health Education", "Nigerian Language"],
  "upper-primary": ["English Studies", "Mathematics", "Basic Science and Technology", "Social Studies", "Civic Education", "Computer Studies", "Agricultural Science", "Creative Arts", "Physical and Health Education", "Religious Studies", "Nigerian Language", "Home Economics"],
  college: ["Mathematics", "English Language", "Biology", "Chemistry", "Physics", "Civic Education", "Economics", "Computer Studies", "Data Processing", "Food and Nutrition", "Yoruba Language", "Further Mathematics"]
};
const sectionClasses = { preschool:["Grade","Prep 1","Prep 2","Nursery 1","Nursery 2"], "lower-primary":["Primary 1","Primary 2"], "upper-primary":["Primary 3","Primary 4","Primary 5","Primary 6"], college:["JS1","JS2","JS3","SS1","SS2","SS3"] };
const defaultSubjects = sectionSubjects[activeSection] || sectionSubjects.college;
const defaultGrades = [
  {grade:"A", min:75, remark:"Excellent"},
  {grade:"B", min:65, remark:"Very good"},
  {grade:"C", min:50, remark:"Good"},
  {grade:"D", min:40, remark:"Pass"},
  {grade:"F", min:0, remark:"Needs improvement"}
];
const skills = [
  "Punctuality", "Neatness", "Honesty", "Self-control", "Leadership",
  "Cooperation", "Initiative", "Emotional stability", "Attitude to work"
];
const ratings = ["Excellent", "Very Good", "Good", "Fair", "Poor"];
let photoData = "";
let schoolLogoData = "";
const defaultSchoolLogo = "assets/school-logo.jpeg";

function addSubject(name = "", ca = "", total = "", firstTerm = "", secondTerm = "") {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input class="subject-input subject-name" aria-label="Subject name" maxlength="70" placeholder="Subject name"></td>
    <td><input class="subject-ca" aria-label="Test score" type="number" min="0" step="0.5" placeholder="0"></td>
    <td><input class="subject-total" aria-label="Total score" type="number" min="0" step="0.5" placeholder="0"></td>
    <td class="previous-term-col"><input class="subject-first-term" aria-label="First term total" type="number" min="0" max="100" step="0.5" placeholder="0"></td>
    <td class="previous-term-col"><input class="subject-second-term" aria-label="Second term total" type="number" min="0" max="100" step="0.5" placeholder="0"></td>
    <td><button type="button" class="remove-row" aria-label="Remove subject">×</button></td>`;
  tr.querySelector(".subject-name").value = name;
  tr.querySelector(".subject-ca").value = ca;
  // Total = maximum marks for that subject (e.g. 40). Teacher enters score and total themselves.
  tr.querySelector(".subject-total").value = total !== "" ? total : "40";

  tr.querySelector(".subject-first-term").value = firstTerm;
  tr.querySelector(".subject-second-term").value = secondTerm;
  tr.querySelectorAll("input").forEach(input => input.addEventListener("input", updatePreview));
  tr.querySelector(".remove-row").addEventListener("click", () => { tr.remove(); updatePreview(); });
  $("subjectRows").appendChild(tr);
  updatePreview();
}

function addGradeRule(grade = "", min = "", remark = "") {
  const row = document.createElement("div");
  row.className = "grade-rule";
  row.innerHTML = `<input class="rule-grade" aria-label="Grade letter" placeholder="Grade" maxlength="5">
    <input class="rule-min" aria-label="Minimum percentage" type="number" min="0" max="100" placeholder="Min %">
    <input class="rule-remark" aria-label="Grade remark" placeholder="Remark" maxlength="40">
    <button type="button" class="remove-row" aria-label="Remove grade">×</button>`;
  row.querySelector(".rule-grade").value = grade;
  row.querySelector(".rule-min").value = min;
  row.querySelector(".rule-remark").value = remark;
  row.querySelectorAll("input").forEach(input => input.addEventListener("input", updatePreview));
  row.querySelector("button").addEventListener("click", () => { row.remove(); updatePreview(); });
  $("gradeRules").appendChild(row);
}

function buildSkills() {
  const container = $("skillsFields");
  skills.forEach((skill, index) => {
    const label = document.createElement("label");
    label.className = "field";
    label.textContent = skill;
    const select = document.createElement("select");
    select.className = "skill-rating";
    select.dataset.skill = skill;
    select.innerHTML = `<option value="">Not rated</option>` + ratings.map(r => `<option>${r}</option>`).join("");
    select.value = index < 4 ? "Very Good" : "";
    select.addEventListener("change", updatePreview);
    label.appendChild(select);
    container.appendChild(label);
  });
}

function getGrades() {
  return [...document.querySelectorAll(".grade-rule")].map(row => ({
    grade: row.querySelector(".rule-grade").value.trim(),
    min: Number(row.querySelector(".rule-min").value),
    remark: row.querySelector(".rule-remark").value.trim()
  })).filter(g => g.grade !== "" && rowHasMin(g));
}
function rowHasMin(g) { return Number.isFinite(g.min) && g.min >= 0 && g.min <= 100; }
function gradeFor(percent) {
  const grades = getGrades().sort((a,b) => b.min - a.min);
  return grades.find(g => percent >= g.min) || {grade:"—", remark:""};
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function value(id, fallback = "—") { return $(id).value.trim() || fallback; }
function number(id, fallback = 0) {
  const n = Number($(id).value);
  return Number.isFinite(n) ? n : fallback;
}
function subjectData() {
  // Fallback max only if a row's Total field is left blank
  const defaultMax = Math.max(1, number("maxCA", 40));
  return [...document.querySelectorAll("#subjectRows tr")].map(tr => {
    const name = tr.querySelector(".subject-name").value.trim();
    const testText = tr.querySelector(".subject-ca").value;
    const totalText = tr.querySelector(".subject-total").value;
    // Test score = marks the student got (e.g. 26)
    const testScore = testText === "" ? 0 : Number(testText);
    // Total = maximum for that test/subject (e.g. 40) — teacher enters this
    const max = totalText === "" ? defaultMax : Math.max(1, Number(totalText));
    // Percentage = score out of total (26/40 = 65%), NOT total/globalMax
    const percent = max > 0 ? (testScore / max) * 100 : 0;
    const grade = gradeFor(percent);
    const firstTerm = Number(tr.querySelector(".subject-first-term").value || 0);
    const secondTerm = Number(tr.querySelector(".subject-second-term").value || 0);
    // Use percentage (out of 100 scale) for term average / cumulative comparisons
    const thirdTerm = percent;
    const cumulative = (firstTerm + secondTerm + thirdTerm) / 3;
    return {name, testScore, total: max, max, percent, grade, firstTerm, secondTerm, cumulative};
  }).filter(s => s.name);
}
function setText(id, text) { $(id).textContent = text; }
function updatePreview() {
  const logoSrc = schoolLogoData || defaultSchoolLogo;
  $("outSchoolLogo").src = logoSrc;
  $("schoolLogoThumb").src = logoSrc;
  const showPrevious = $("term").value === "Third Term";
  document.querySelectorAll(".previous-term-col").forEach(el => { el.style.display = showPrevious ? "table-cell" : "none"; });
  const fields = [
    ["outSchoolName","schoolName","YOUR SCHOOL NAME"],["outMotto","schoolMotto","School motto / slogan"],
    ["outContact","schoolContact","School address and contact"],["outStudentName","studentName","Student's full name"],
    ["outAdmission","admissionNo","—"],["outClass","studentClass","—"],["outArm","classArm","—"],
    ["outTerm","term",null],["outSession","session","—"],["outOpened","daysOpened","—"],
    ["outPresent","daysPresent","—"],["outTeacherComment","teacherComment","—"],
    ["outPrincipalComment","principalComment","—"],["outTeacherName","teacherName","—"],
    ["outPrincipalName","principalName","—"],["outCloses","schoolCloses","—"],
    ["outNextTerm","nextTerm","—"],["outPromotion","promotion","PROMOTION STATUS"],
    ["outOverallRemark","overallRemark",""]
  ];
  fields.forEach(([out,input,fallback]) => setText(out, fallback === null ? $(input).value : value(input, fallback)));
  const subjects = subjectData();
  // Marks scored = sum of test scores (what students got); obtainable = sum of totals (max per subject)
  const totalScored = subjects.reduce((sum, s) => sum + s.testScore, 0);
  const totalPossible = subjects.reduce((sum, s) => sum + s.max, 0);
  const isSS2 = /ss\s*2|senior secondary 2/i.test($("studentClass").value);
  const isThirdTerm = $("term").value === "Third Term";
  const cumulativeAverage = subjects.length ? subjects.reduce((sum, s) => sum + (isThirdTerm && isSS2 ? s.cumulative : s.percent), 0) / subjects.length : 0;
  const average = subjects.length ? subjects.reduce((sum, s) => sum + s.percent, 0) / subjects.length : 0;
  $("outSubjectHead").innerHTML = `<tr><th>SUBJECTS</th><th>TEST SCORE</th><th>TOTAL</th><th>GRADE</th><th>REMARK</th></tr>`;
  const reportColspan = 5;
  // Show score out of total, e.g. 26 and 40 — grade from 26/40 percentage
  $("outSubjectRows").innerHTML = subjects.length
    ? subjects.map(s => `<tr><td>${escapeHTML(s.name)}</td><td>${fmt(s.testScore)}</td><td><b>${fmt(s.total)}</b></td><td><b>${escapeHTML(s.grade.grade)}</b></td><td>${escapeHTML(s.grade.remark || "")}</td></tr>`).join("")
    : `<tr><td colspan="${reportColspan}">Add subjects and scores using the form.</td></tr>`;
  const footCols = 2;
  document.querySelector(".report-table:not(.skills-table) tfoot tr:first-child th").colSpan = footCols;
  document.querySelector(".report-table:not(.skills-table) tfoot tr:last-child th").colSpan = footCols;
  setText("outObtainable", fmt(totalPossible));
  setText("outTotal", fmt(totalScored));
  setText("outAverage", subjects.length ? `${average.toFixed(1)}%` : "—");
  setText("outTermAverage", subjects.length ? `${average.toFixed(1)}%` : "—");
  setText("outCumAverage", subjects.length ? (isThirdTerm && isSS2 ? `${cumulativeAverage.toFixed(1)}%` : `${average.toFixed(1)}%`) : "—");
  const avgLabel = document.querySelector(".term-averages > div:last-child span");
  if (avgLabel) avgLabel.textContent = isThirdTerm && isSS2 ? "SS2 CUMULATIVE AVERAGE" : "CUMULATIVE AVERAGE";
  $("outSkillsRows").innerHTML = skills.map(skill => {
    const select = [...document.querySelectorAll(".skill-rating")].find(s => s.dataset.skill === skill);
    const selected = select?.value || "";
    return `<tr><td>${escapeHTML(skill)}</td>${ratings.map(r => `<td class="${selected===r?'marked':''}">${selected===r?'✓':''}</td>`).join("")}</tr>`;
  }).join("");
  // Score cannot exceed its row total; total itself has a sensible upper bound
  document.querySelectorAll("#subjectRows tr").forEach(tr => {
    const maxVal = Number(tr.querySelector(".subject-total").value) || number("maxCA", 40);
    const scoreInput = tr.querySelector(".subject-ca");
    if (scoreInput) scoreInput.max = Math.max(1, maxVal);
  });

  if (photoData) $("photoFrame").innerHTML = `<img src="${photoData}" alt="Student photograph">`;
  else $("photoFrame").innerHTML = `<span>STUDENT<br>PHOTO</span>`;
}
function collectResultPayload() {
  const maxCA = Math.max(1, number("maxCA", 100));
  return {
    school: { name: value("schoolName", "STERNFIELD COLLEGE"), motto: value("schoolMotto", "Raising Global Leaders"), contact: value("schoolContact", ""), logoDataUrl: schoolLogoData || null },
    student: { name: value("studentName", ""), admissionNumber: value("admissionNo", ""), classLevel: value("studentClass", ""), classArm: value("classArm", ""), photoDataUrl: photoData || null },
    academic: { term: value("term", ""), session: value("session", ""), daysOpened: number("daysOpened", 0), daysPresent: number("daysPresent", 0), nextTerm: value("nextTerm", ""), promotion: value("promotion", ""), maxTest: maxCA, subjects: subjectData(), gradingRules: getGrades() },
    assessment: { teacherComment: value("teacherComment", ""), principalComment: value("principalComment", ""), teacherName: value("teacherName", ""), principalName: value("principalName", ""), schoolCloses: value("schoolCloses", ""), overallRemark: value("overallRemark", ""), skills: [...document.querySelectorAll(".skill-rating")].map(el => ({ skill: el.dataset.skill, rating: el.value || "" })) },
    workflow: { status: "pending_admin_review", submittedAt: new Date().toISOString() }
  };
}
async function sendResultToAdmin() {
  const form = $("resultForm");
  if (!form.reportValidity()) return;
  const payload = collectResultPayload();
  if (window.__SAMS_EDITING_DRAFT_ID__) payload.workflow.editingDraftId = window.__SAMS_EDITING_DRAFT_ID__;
  if (!payload.student.admissionNumber) { alert("Enter the student's admission number before submitting."); $("admissionNo").focus(); return; }
  if (!payload.academic.subjects.length) { alert("Add at least one subject and score before submitting."); return; }
  const button = $("sendToAdminBtn");
  const status = $("submissionStatus");
  button.disabled = true; button.textContent = "Sending to Admin…";
  status.textContent = "Submitting this result securely for administrator review…";
  try {
    const response = await window.SAMSApi.request(
      window.__SAMS_EDITING_DRAFT_ID__ ? "/api/teacher/test-results/" + encodeURIComponent(window.__SAMS_EDITING_DRAFT_ID__) : "/api/teacher/test-results",
      { method: window.__SAMS_EDITING_DRAFT_ID__ ? "PUT" : "POST", body: payload }
    );
    status.textContent = response.updated
      ? "Your corrected result has been saved and sent back to Admin for review. The original draft has been updated."
      : response.source === "local"
        ? `Saved to this browser's preview queue. Reference: ${response.reference || response.id || "Pending review"}. Admin can review it on this same browser.`
        : `Submitted successfully. Reference: ${response.reference || response.id || "Pending review"}. The administrator can now review this result.`;
    status.className = "submission-status success";
    button.textContent = "Submitted to Admin";
  } catch (error) {
    status.textContent = error.message || "Submission failed. Check your connection and backend configuration, then try again.";
    status.className = "submission-status error";
    button.disabled = false; button.textContent = "Send result to Admin for review";
  }
}
function fmt(n) { return Number.isInteger(n) ? String(n) : n.toFixed(1); }
function printReport() {
  updatePreview();
  const name = value("studentName", "student-result").replace(/[^\w\-]+/g, "-");
  document.title = `Test-Test-Result-${name}`;
  window.print();
  setTimeout(() => document.title = "Test Result Generator | Sternfield SAMS", 1000);
}
function resetForm() {
  if (!confirm("Clear the student details and scores?")) return;
  $("resultForm").reset();
  $("subjectRows").innerHTML = "";
  defaultSubjects.slice(0, 8).forEach(s => addSubject(s));
  photoData = "";
  $("schoolLogoInput").value = "";
  schoolLogoData = "";
  localStorage.removeItem("sams_custom_school_logo");
  $("schoolLogoFileName").textContent = "Current school logo";
  $("photoFrame").innerHTML = "<span>STUDENT<br>PHOTO</span>";
  updatePreview();
}
function loadDemo() {
  $("schoolName").value = "STERNFIELD COLLEGE";
  $("schoolMotto").value = "Raising global leaders";
  $("schoolContact").value = "School address • Phone • Email";
  $("studentName").value = "Sample Student";
  $("admissionNo").value = "SC/2026/001";
  $("studentClass").value = "SS 1";
  $("classArm").value = "Apex";
  $("term").value = "Third Term";
  $("session").value = "2026/2027";
  $("daysOpened").value = "100";
  $("daysPresent").value = "95";
  $("nextTerm").value = "Monday, 11 January 2027";
  $("promotion").value = "PROMOTED TO SS 2";
  $("teacherComment").value = "A promising performance. Keep working hard.";
  $("principalComment").value = "Continue to aim for excellence.";
  $("teacherName").value = "Class Teacher";
  $("principalName").value = "Principal";
  $("schoolCloses").value = "Friday, 18 December 2026";
  $("overallRemark").value = "Good performance";
  $("subjectRows").innerHTML = "";
  // [subject, testScore obtained, total/max] — e.g. 26 out of 40
  [
    ["Mathematics", 26, 40],
    ["English Language", 32, 40],
    ["Biology", 28, 40],
    ["Chemistry", 24, 40],
    ["Physics", 30, 40],
    ["Civic Education", 35, 40],
    ["Economics", 29, 40],
    ["Computer Studies", 34, 40]
  ].forEach(s => addSubject(...s));
  updatePreview();
}

$("addSubjectBtn").addEventListener("click", () => addSubject());
$("toggleGradingBtn").addEventListener("click", () => {
  const panel = $("gradingPanel");
  panel.hidden = !panel.hidden;
  $("toggleGradingBtn").textContent = panel.hidden ? "Configure" : "Hide rules";
  $("toggleGradingBtn").setAttribute("aria-expanded", String(!panel.hidden));
});
$("addGradeBtn").addEventListener("click", () => addGradeRule());
$("printBtn").addEventListener("click", printReport);
$("printTopBtn").addEventListener("click", printReport);
$("loadDemoBtn").addEventListener("click", loadDemo);
$("resetBtn").addEventListener("click", resetForm);
$("sendToAdminBtn").addEventListener("click", sendResultToAdmin);
$("resultForm").addEventListener("submit", event => { event.preventDefault(); updatePreview(); $("reportCard").scrollIntoView({behavior:"smooth",block:"start"}); });
$("studentPhoto").addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (!file) { photoData = ""; updatePreview(); return; }
  if (!file.type.startsWith("image/")) { alert("Please select an image file."); return; }
  if (file.size > 5 * 1024 * 1024) { alert("Please choose an image smaller than 5 MB."); event.target.value = ""; return; }
  const reader = new FileReader();
  reader.onload = () => { photoData = reader.result; updatePreview(); };
  reader.readAsDataURL(file);
});
document.querySelectorAll("#resultForm input:not([type=file]), #resultForm select, #resultForm textarea").forEach(el => el.addEventListener("input", updatePreview));
$("maxCA").addEventListener("input", updatePreview);

$("term").addEventListener("change", updatePreview);
$("studentClass").addEventListener("change", updatePreview);
buildSkills();
const classSelect = $("studentClass");
if (classSelect) {
  const keep = classSelect.value;
  classSelect.innerHTML = '<option value="">Select class</option>' + (sectionClasses[activeSection] || sectionClasses.college).map(c => `<option value="${c}">${c}</option>`).join("");
  if (keep && (sectionClasses[activeSection] || sectionClasses.college).includes(keep)) classSelect.value = keep;
}
defaultGrades.forEach(g => addGradeRule(g.grade,g.min,g.remark));
defaultSubjects.forEach(s => addSubject(s));

$("schoolLogoInput").addEventListener("change", event => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) { alert("Please choose an image file for the school logo."); event.target.value = ""; return; }
  if (file.size > 2 * 1024 * 1024) { alert("Please choose a school logo smaller than 2 MB."); event.target.value = ""; return; }
  const reader = new FileReader();
  reader.onload = () => {
    schoolLogoData = String(reader.result || "");
    try { localStorage.setItem("sams_custom_school_logo", schoolLogoData); } catch (error) { console.warn("The logo will be used for this session but could not be saved in this browser.", error); }
    $("schoolLogoFileName").textContent = file.name;
    updatePreview();
  };
  reader.onerror = () => alert("The school logo could not be read. Please try another image.");
  reader.readAsDataURL(file);
});
try {
  schoolLogoData = localStorage.getItem("sams_custom_school_logo") || "";
  if (schoolLogoData) $("schoolLogoFileName").textContent = "Saved custom school logo";
} catch (_) {}

updatePreview();

/* Load a rejected/pending draft so the teacher can review and re-edit it */
async function loadDraftFromQuery() {
  try {
    const params = new URLSearchParams(location.search);
    const draftId = params.get("draft");
    if (!draftId) return;
    const key = `sams.results.workflow.${activeSection}.v1`;
    let rows = [];
    try { rows = JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) { rows = []; }
    let item = rows.find(r => String(r.id) === String(draftId));
    // In connected mode, the teacher's history may live on the server rather than this browser.
    if (!item && window.SAMSApi?.getTeacherResults) {
      try {
        const history = await window.SAMSApi.getTeacherResults();
        item = (history.items || []).find(r => String(r.id) === String(draftId));
      } catch (historyError) { console.warn("Could not retrieve the server-side draft", historyError); }
    }
    if (!item) {
      const status = $("submissionStatus");
      if (status) {
        status.textContent = "This draft could not be found in this browser. It may have been submitted on another device.";
        status.className = "submission-status";
      }
      return;
    }
    const payload = item.payload || item.result || item;
    const student = payload.student || item.student || {};
    const academic = payload.academic || item.academic || {};
    const assessment = payload.assessment || {};
    const school = payload.school || {};

    if ($("schoolName") && school.name) $("schoolName").value = school.name;
    if ($("schoolMotto") && school.motto) $("schoolMotto").value = school.motto;
    if ($("schoolContact") && school.contact) $("schoolContact").value = school.contact;
    if (school.logoDataUrl) {
      schoolLogoData = school.logoDataUrl;
      if ($("schoolLogoFileName")) $("schoolLogoFileName").textContent = "Loaded from draft";
    }

    if ($("studentName")) $("studentName").value = student.name || "";
    if ($("admissionNo")) $("admissionNo").value = student.admissionNumber || "";
    if ($("studentClass")) $("studentClass").value = student.classLevel || "";
    if ($("classArm")) $("classArm").value = student.classArm || "";
    if (student.photoDataUrl) {
      photoData = student.photoDataUrl;
      if ($("photoFrame")) $("photoFrame").innerHTML = `<img src="${student.photoDataUrl}" alt="Student photo">`;
    }

    if ($("term")) $("term").value = academic.term || "";
    if ($("session")) $("session").value = academic.session || "";
    if ($("daysOpened")) $("daysOpened").value = academic.daysOpened ?? "";
    if ($("daysPresent")) $("daysPresent").value = academic.daysPresent ?? "";
    if ($("nextTerm")) $("nextTerm").value = academic.nextTerm || "";
    if ($("promotion")) $("promotion").value = academic.promotion || "";
    if ($("maxCA") && academic.maxCA != null) $("maxCA").value = academic.maxCA;
    if ($("maxExam") && academic.maxExam != null) $("maxExam").value = academic.maxExam;

    if ($("teacherComment")) $("teacherComment").value = assessment.teacherComment || "";
    if ($("principalComment")) $("principalComment").value = assessment.principalComment || "";
    if ($("teacherName")) $("teacherName").value = assessment.teacherName || "";
    if ($("principalName")) $("principalName").value = assessment.principalName || "";
    if ($("schoolCloses")) $("schoolCloses").value = assessment.schoolCloses || "";
    if ($("overallRemark")) $("overallRemark").value = assessment.overallRemark || "";

    if (Array.isArray(assessment.skills)) {
      assessment.skills.forEach(s => {
        const el = document.querySelector(`.skill-rating[data-skill="${CSS.escape(s.skill || "")}"]`);
        if (el && s.rating) el.value = s.rating;
      });
    }

    if (Array.isArray(academic.gradingRules) && academic.gradingRules.length && $("gradeRules")) {
      $("gradeRules").innerHTML = "";
      academic.gradingRules.forEach(g => addGradeRule(g.grade || "", g.min ?? "", g.remark || ""));
    }

    if (Array.isArray(academic.subjects) && $("subjectRows")) {
      $("subjectRows").innerHTML = "";
      academic.subjects.forEach(sub => {
        addSubject(
          sub.name || sub.subject || "",
          sub.ca ?? sub.CA ?? "",
          sub.exam ?? sub.Exam ?? "",
          sub.firstTerm ?? "",
          sub.secondTerm ?? ""
        );
      });
    }

    // Keep draft id so resubmit can update the same record if API supports it
    window.__SAMS_EDITING_DRAFT_ID__ = item.id;

    const status = $("submissionStatus");
    if (status) {
      const st = item.status || "returned";
      const reason = item.reviewNote ? ` Admin reason: ${item.reviewNote}` : "";
      status.textContent = `Loaded rejected/returned draft for editing (${st}). Review the report below, correct it, then send to Admin again.${reason}`;
      status.className = "submission-status";
    }
    if (typeof updatePreview === "function") updatePreview();
    const card = $("reportCard");
    if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    console.warn("Could not load draft", err);
  }
}

loadDraftFromQuery().catch(e => console.warn("Could not load draft", e));


let installPromptEvent;
const installButton = document.getElementById("installBtn");
window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); installPromptEvent = event; if (installButton) installButton.hidden = false; });
if (installButton) installButton.addEventListener("click", async () => { if (!installPromptEvent) { alert("To install: open this site in Chrome, tap the menu (⋮), then choose Install app or Add to Home screen."); return; } installPromptEvent.prompt(); await installPromptEvent.userChoice; installPromptEvent = null; installButton.hidden = true; });
window.addEventListener("appinstalled", () => { if (installButton) installButton.hidden = true; });
