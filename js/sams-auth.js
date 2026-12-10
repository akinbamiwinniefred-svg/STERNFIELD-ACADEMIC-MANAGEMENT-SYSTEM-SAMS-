/* SAMS sign-in guard.
   - With backend: verifies session cookie and blocks wrong-role areas.
   - Without backend (preview): uses sessionStorage role lock so URL typing cannot open another role's pages.
*/
(function () {
  "use strict";
  var base = (window.SAMS_CONFIG && window.SAMS_CONFIG.API_BASE_URL) || "";
  var auth = window.SAMS_AUTH = { backend: !!base, user: null };

  auth.request = function (path, options) {
    options = options || {};
    return fetch(base + path, {
      method: options.method || "GET",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var e = new Error(data.message || ("Request failed (" + r.status + ")"));
          e.status = r.status;
          throw e;
        }
        return data;
      });
    });
  };

  function pathInfo() {
    var path = location.pathname;
    var m = path.match(/\/(admin|teacher|class-teacher|subject-teacher|student)\//);
    var matchedArea = m ? m[1] : null;
    var area = (matchedArea === 'class-teacher' || matchedArea === 'subject-teacher') ? 'teacher' : matchedArea;
    return {
      path: path,
      area: area,
      root: m ? path.slice(0, m.index + 1) : "/",
      isAuthPage: /\/(login|signup|role-selection)\.html$/i.test(path)
    };
  }

  function dashboardFor(user, root) {
    if (user.role === "teacher") {
      var pref = sessionStorage.getItem("samsTeacherRole");
      var section = localStorage.getItem("sams.activeSection") || "college";
      if ((user.isSubjectTeacher && (!user.isClassTeacher || pref === "subject")) || pref === "subject") return root + "subject-teacher/dashboard.html";
      return section === "college" ? root + "class-teacher/dashboard.html" : root + "teacher/" + section + "-dashboard.html";
    }
    if (user.role === "admin") {
      var section = localStorage.getItem("sams.activeSection") || "college";
      return root + "admin/" + (section === "college" ? "college-dashboard.html" : section + "-dashboard.html");
    }
    if (user.role === "student") {
      var studentSection = localStorage.getItem("sams.activeSection") || "college";
      return root + "student/" + studentSection + "-dashboard.html";
    }
    return root + user.role + "/dashboard.html";
  }

  function saveLocalSession(user) {
    try {
      sessionStorage.setItem("sams.session", JSON.stringify({
        id: user.id || user.email || "",
        role: user.role,
        email: user.email || "",
        fullName: user.fullName || user.full_name || ""
      }));
    } catch (e) { /* ignore */ }
  }

  function readLocalSession() {
    try {
      var raw = sessionStorage.getItem("sams.session");
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  auth.saveLocalSession = saveLocalSession;
  auth.clearLocalSession = function () {
    try { sessionStorage.removeItem("sams.session"); } catch (e) { /* ignore */ }
  };

  var info = pathInfo();
  if (!info.area || info.isAuthPage) return;

  // ---------- Backend mode: hard server check ----------
  if (base) {
    function xhr(method, url) {
      var x = new XMLHttpRequest();
      x.open(method, base + url, false);
      x.withCredentials = true;
      try { x.send(null); } catch (e) { return { status: 0, data: null }; }
      var data = null;
      try { data = JSON.parse(x.responseText); } catch (e) { /* not JSON */ }
      return { status: x.status, data: data };
    }

    document.documentElement.style.visibility = "hidden";
    var me = xhr("GET", "/api/auth/me");
    if (me.status !== 200 || !me.data || !me.data.user) {
      location.replace(info.root + info.area + "/login.html?next=" + encodeURIComponent(info.path.slice(info.root.length - 1) + location.search));
      return;
    }
    var user = auth.user = me.data.user;
    saveLocalSession(user);

    // Wrong portal: student must not stay on teacher/admin, etc.
    if (user.role !== info.area) {
      location.replace(dashboardFor(user, info.root));
      return;
    }
    if (info.area === "teacher") {
      var activeSection = localStorage.getItem("sams.activeSection") || "college";
      var subjectOnlyPage = /\/subject-teacher\//i.test(info.path) || /subject-(dashboard|attendance|calendar)\.html$/i.test(info.path);
      var classOnlyPage = /\/class-teacher\//i.test(info.path) || /(?:generate-result\.html|test-result\.html|parent-contacts\.html|resultcraft\/|test-resultcraft\/)/i.test(info.path);
      if (subjectOnlyPage && ((!user.isSubjectTeacher && sessionStorage.getItem("samsTeacherRole") !== "subject") || activeSection !== "college")) {
        location.replace(dashboardFor(user, info.root));
        return;
      }
      if (activeSection === "college" && user.isSubjectTeacher && !user.isClassTeacher && classOnlyPage) {
        location.replace(dashboardFor(user, info.root));
        return;
      }
    }

    // Per-user local data sync (unchanged behaviour)
    var TRACKED = [
      "sams.teacher.parentContacts.v1", "sams.teacher.lessonNotes.v1", "sams.subject.attendance.v1",
      "sams.subject.attendance.subjects.v3", "sams.subject.attendance.registers.v3", "sams.class.attendance.registers.v2",
      "sams.student.reading.v1", "sams.student.goals.v1", "sams.testResultDraft"
    ];
    var rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem, rawGet = Storage.prototype.getItem;
    try {
      if (rawGet.call(localStorage, "sams.sync.uid") !== user.id) {
        TRACKED.forEach(function (k) { rawRemove.call(localStorage, k); });
        rawSet.call(localStorage, "sams.sync.uid", user.id);
      }
      var saved = xhr("GET", "/api/me/data");
      var items = (saved.status === 200 && saved.data && saved.data.items) || {};
      Object.keys(items).forEach(function (k) {
        if (TRACKED.indexOf(k) !== -1) rawSet.call(localStorage, k, items[k]);
      });
    } catch (e) { /* continue */ }

    var pending = {}, timer = null;
    function flush() {
      clearTimeout(timer); timer = null;
      Object.keys(pending).forEach(function (key) {
        delete pending[key];
        var value = rawGet.call(localStorage, key);
        var url = base + "/api/me/data/" + encodeURIComponent(key);
        var opts = { credentials: "include", keepalive: true, headers: { "Content-Type": "application/json" } };
        if (value === null) opts.method = "DELETE";
        else { opts.method = "PUT"; opts.body = JSON.stringify({ value: value }); }
        fetch(url, opts).catch(function () { /* offline */ });
      });
    }
    function queue(key) {
      if (TRACKED.indexOf(key) === -1) return;
      pending[key] = true;
      clearTimeout(timer);
      timer = setTimeout(flush, 700);
    }
    Storage.prototype.setItem = function (key, val) {
      rawSet.call(this, key, val);
      queue(key);
    };
    Storage.prototype.removeItem = function (key) {
      rawRemove.call(this, key);
      queue(key);
    };

    document.documentElement.style.visibility = "";
    return;
  }

  // ---------- Preview mode (no backend URL): soft role lock ----------
  var session = readLocalSession();
  if (!session || !session.role) {
    // Allow browsing for demo, but mark that protected write actions still need backend.
    return;
  }
  if (session.role !== info.area) {
    location.replace(dashboardFor({ role: session.role }, info.root));
    return;
  }
  if (info.area === "teacher") {
    var section = localStorage.getItem("sams.activeSection") || "college";
    var subjectMode = section === "college" && sessionStorage.getItem("samsTeacherRole") === "subject";
    if (/\/subject-teacher\//i.test(info.path) && !subjectMode) location.replace(info.root + "class-teacher/dashboard.html");
    if (/\/class-teacher\//i.test(info.path) && subjectMode) location.replace(info.root + "subject-teacher/dashboard.html");
    if (/subject-(dashboard|attendance|calendar)\.html$/i.test(info.path) && !subjectMode) location.replace(info.root + "class-teacher/dashboard.html");
    if (subjectMode && /(?:generate-result\.html|test-result\.html|parent-contacts\.html|resultcraft\/|test-resultcraft\/)/i.test(info.path)) location.replace(info.root + "subject-teacher/dashboard.html");
  }
})();
