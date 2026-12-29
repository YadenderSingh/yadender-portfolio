/* UMS Registrar's Ledger — Frontend Controller */
(function () {
  "use strict";

  const SCHEMA = window.UMS_SCHEMA || {
    deptKey: "dept_code", hasProgram: true, yearKey: "year",
    gradeScoreKey: "marks", gradeMethod: "POST", gradeCourseKey: "course_code",
    gradeStudentKey: "student_id", rbacMethod: "POST", rbacUsesChanges: true, gpaScale: 10
  };
  const state = {
    user: null, perms: {}, canEditGrades: false, depts: [],
    masterDepts: [], masterCourses: [], masterDept: "",
    page: 1, limit: 10, total: 0, breaches: 0, students: [], rbac: null, dirty: new Map()
  };
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
  const pad2 = (n) => String(Math.max(1, Number(n) || 1)).padStart(2, "0");
  const scoreTone = (s) => s >= 75 ? "emerald" : s >= 60 ? "cobalt" : s >= 50 ? "amber" : "vermilion";
  const scoreLetter = (s) => s >= 90 ? "A+" : s >= 80 ? "A" : s >= 73 ? "B+" : s >= 66 ? "B" : s >= 60 ? "C" : s >= 50 ? "D" : "F";
  const roleCls = (r) => ({ admin: "stamp-vermilion", faculty: "stamp-amber", student: "stamp-cobalt" }[String(r || "").toLowerCase()] || "stamp-emerald");

  function toast(msg, tone = "allow") {
    const el = $("global-toast");
    el.textContent = msg;
    el.className = "stamp-alert " + (tone === "deny" ? "alert-deny" : tone === "info" ? "alert-info" : "alert-allow");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add("hidden"), 5200);
  }

  function setPerms(pObj) {
    if (!pObj || typeof pObj !== "object" || Array.isArray(pObj)) return;
    const out = {};
    Object.entries(pObj).forEach(([k, v]) => { out[k] = Boolean(v); });
    state.perms = out;
  }

  function hasPerm(code, fallback) {
    if (Object.prototype.hasOwnProperty.call(state.perms, code)) return Boolean(state.perms[code]);
    return Boolean(fallback);
  }

  const roleLower = () => String(state.user?.role || "").toLowerCase();
  const isAdmin = () => roleLower() === "admin";
  const isFaculty = () => roleLower() === "faculty";
  const isStudent = () => roleLower() === "student";
  const isGuest = () => roleLower() === "guest";

  const canViewCatalog = () => hasPerm("READ_PUBLIC_CATALOG", true);
  const canViewStudentsTab = () => !isGuest() && hasPerm("READ_STUDENT_PROFILES", !isGuest());
  const canBrowseAllStudents = () => (isAdmin() || isFaculty()) && hasPerm("READ_STUDENT_PROFILES", true);
  const canModifyStudents = () => isAdmin() && hasPerm("MODIFY_RBAC_PERMISSIONS", true);
  const canViewGrades = () => !isGuest();
  const canEditGradesPerm = () => hasPerm("UPDATE_GRADE_LEDGER", isAdmin() || isFaculty());
  const canExportCsv = () => hasPerm("EXPORT_300_MASTER_RECORDS", isAdmin() || isFaculty());
  const canViewRbac = () => isAdmin();
  const canViewAudit = () => hasPerm("INSPECT_SECURITY_AUDIT_LOG", isAdmin());

  function isTabAllowed(tab) {
    if (tab === "dashboard") return true;
    if (tab === "students") return canViewStudentsTab();
    if (tab === "master-data") return canViewCatalog();
    if (tab === "grades") return canViewGrades();
    if (tab === "rbac") return canViewRbac();
    if (tab === "audit") return canViewAudit();
    return false;
  }

  function applyRoleChrome() {
    const showExport = canExportCsv();
    $("header-export-btn")?.classList.toggle("hidden", !showExport);
    $("students-export-btn")?.classList.toggle("hidden", !showExport);
    $("add-student-btn")?.classList.toggle("hidden", !canModifyStudents());

    const stuTab = document.querySelector('.tab-btn[data-tab="students"]');
    if (stuTab) {
      stuTab.classList.toggle("hidden", !canViewStudentsTab());
      stuTab.innerHTML = isStudent()
        ? '<span class="tab-idx">02</span> My Record'
        : '<span class="tab-idx">02</span> Students';
    }
    document.querySelector('.tab-btn[data-tab="master-data"]')?.classList.toggle("hidden", !canViewCatalog());
    document.querySelector('.tab-btn[data-tab="grades"]')?.classList.toggle("hidden", !canViewGrades());
    document.querySelector('.tab-btn[data-tab="rbac"]')?.classList.toggle("hidden", !canViewRbac());
    document.querySelector('.tab-btn[data-tab="audit"]')?.classList.toggle("hidden", !canViewAudit());

    const stuToolbar = document.querySelector("#tab-students .toolbar");
    const stuPager = document.querySelector("#tab-students .pagination-bar");
    const stuIdx = document.querySelector("#tab-students .section-index");
    const stuTitle = document.querySelector("#tab-students .section-title");
    if (stuToolbar) stuToolbar.classList.toggle("hidden", isStudent());
    if (stuPager) stuPager.classList.toggle("hidden", isStudent());
    if (stuIdx) stuIdx.textContent = isStudent() ? "02 / MY RECORD" : "02 / STUDENTS";
    if (stuTitle) stuTitle.textContent = isStudent() ? "My Student Record" : "Master Student Directory";

    $("grade-stu-filter")?.classList.toggle("hidden", isStudent());
    $("breach-stamp-main")?.classList.toggle("hidden", !canViewAudit());
    $("security-seal-box")?.closest(".ledger-card")?.classList.toggle("hidden", !canViewAudit());
    $("security-seal-box")?.closest(".asym-grid")?.classList.toggle("single-col", !canViewAudit());
    $("dashboard-rbac-ledger")?.closest(".ledger-card")?.classList.toggle("hidden", !canViewRbac());
    updateTicker();
  }

  function updateTicker(total, breaches) {
    if (typeof total === "number" && total > 0) state.total = total;
    if (typeof breaches === "number") state.breaches = breaches;
    const pill = $("ticker-breach");
    if (!canViewAudit()) {
      const label = isStudent() ? "STUDENT PORTAL" : isGuest() ? "PUBLIC CATALOG" : "FACULTY PORTAL";
      $("ticker-text").textContent = "UNIVERSITY MANAGEMENT SYSTEM · " + label;
      pill.classList.add("hidden");
      $("breach-stamp-main")?.classList.add("hidden");
      return;
    }
    const cnt = state.total > 0 ? state.total + " MASTER RECORDS" : "300 MASTER RECORDS";
    const bTxt = state.breaches === 0 ? "0 UNAUTHORIZED BREACHES" : state.breaches + " UNAUTHORIZED BREACHES";
    $("ticker-text").textContent = "SQLITE · " + cnt + " · RBAC ENFORCED · " + bTxt;
    pill.classList.remove("hidden");
    pill.textContent = state.breaches === 0 ? "0 BREACHES" : state.breaches + " BREACHES";
    pill.className = "ticker-pill " + (state.breaches === 0 ? "ok" : "bad");
    ["breach-stamp-main", "audit-breach-stamp"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.classList.remove("hidden");
      el.textContent = id === "breach-stamp-main" ? bTxt : pill.textContent;
      el.className = "stamp " + (state.breaches === 0 ? "stamp-emerald" : "stamp-vermilion");
    });
  }

  async function api(url, opts = {}) {
    const req = { credentials: "same-origin", ...opts };
    if (req.body !== undefined && typeof req.body === "object" && !(req.body instanceof FormData)) {
      req.headers = { "Content-Type": "application/json", ...(req.headers || {}) };
      req.body = JSON.stringify(req.body);
    }
    const res = await fetch(url, req);
    const ct = res.headers.get("content-type") || "";
    let data = {};
    if (ct.includes("application/json")) { try { data = await res.json(); } catch (_) {} }
    else if (!res.ok) data = { error: (await res.text().catch(() => "")) || ("HTTP " + res.status) };
    if (!res.ok) { const e = new Error(data.detail || data.error || data.message || ("HTTP " + res.status)); e.status = res.status; throw e; }
    return data;
  }

  function renderDenied(id, err) {
    $(id).innerHTML = `<div class="denied-panel"><span class="stamp stamp-vermilion stamp-tilt">HTTP ${esc(err.status || 403)} · DENY</span><h3>Access Restricted by Server RBAC</h3><p>${esc(err.message || "Permission denied and logged.")}</p></div>`;
  }

  function normUser(p) {
    const u = p.user || p;
    if (!u || (!u.email && !u.role) || p.authenticated === false) return null;
    return {
      email: u.email || "", name: u.full_name || u.name || u.email || "User",
      role: u.role || "Guest", perms: u.permissions || u.perms || p.permissions || {}
    };
  }

  function normStu(s) {
    return {
      routeId: s.student_id ?? s.id ?? s.roll_no ?? "",
      roll: String(s.roll_no ?? s.student_id ?? s.id ?? ""),
      name: s.full_name ?? s.name ?? "", email: s.email ?? "",
      dept: s.dept_code ?? s.department_code ?? s.dept ?? s.department ?? "",
      program: s.program ?? "", year: Number(s.year ?? s.semester ?? 1),
      gpa: Number(s.gpa ?? s.cgpa ?? 0), status: s.status ?? "Active"
    };
  }

  function normGrade(g) {
    const sc = Number(g.marks ?? g.score ?? g.percentage ?? 0);
    return {
      id: g.id ?? g.grade_id ?? "",
      studentId: String(g.student_id ?? g.roll_no ?? ""),
      roll: String(g.roll_no ?? g.student_id ?? ""),
      name: g.student_name ?? g.full_name ?? g.name ?? "",
      course: String(g.course_code ?? g.course ?? ""),
      title: g.course_title ?? g.title ?? "",
      score: sc,
      letter: g.letter_grade ?? g.grade ?? scoreLetter(sc),
      updatedBy: g.updated_by ?? g.faculty ?? "—",
      updatedAt: g.updated_at ?? ""
    };
  }

  function normRbac(data) {
    const roles = Array.isArray(data.roles) && data.roles.length ? data.roles : (window.UMS_META?.roles || ["Admin","Faculty","Student","Guest"]);
    const perms = [];
    const seen = new Set();
    const addPerm = (code, desc, res, act) => {
      if (!code || seen.has(code)) return;
      seen.add(code);
      const parts = String(code).split(/[:.]/);
      perms.push({ code, description: desc || code, resource: res || parts[0] || "", action: act || parts[1] || "" });
    };
    (Array.isArray(data.permissions) ? data.permissions : []).forEach((p) => {
      if (typeof p === "string") addPerm(p, p);
      else addPerm(p.code || p.key || (p.resource && p.action ? p.resource + ":" + p.action : ""), p.description || p.label, p.resource, p.action);
    });
    const matrix = {};
    roles.forEach((r) => { matrix[r] = {}; });
    const src = data.matrix || data.rules || data.rbac || {};
    if (Array.isArray(src)) {
      src.forEach((row) => {
        const c = row.code || row.key || (row.resource && row.action ? row.resource + ":" + row.action : "");
        if (!matrix[row.role]) matrix[row.role] = {};
        matrix[row.role][c] = Boolean(row.allowed ?? row.enabled ?? row.value);
        addPerm(c, row.description || row.label, row.resource, row.action);
      });
    } else if (src && typeof src === "object") {
      Object.entries(src).forEach(([role, map]) => {
        if (!matrix[role]) matrix[role] = {};
        if (Array.isArray(map)) map.forEach((c) => { matrix[role][c] = true; addPerm(c, c); });
        else if (map && typeof map === "object") Object.entries(map).forEach(([c, v]) => { matrix[role][c] = Boolean(v); addPerm(c, c); });
      });
    }
    const locked = new Set(Array.isArray(data.locked) ? data.locked : []);
    perms.forEach((p) => {
      if (["MODIFY_RBAC_PERMISSIONS", "rbac:update", "rbac:read"].includes(p.code)) locked.add("Admin:" + p.code);
    });
    return { roles, perms, matrix, locked };
  }

  function renderDemoButtons() {
    const grid = $("demo-grid");
    grid.innerHTML = (window.UMS_DEMO_ACCOUNTS || []).map((a) => `
      <button type="button" class="demo-btn" data-email="${esc(a.email)}" data-hint="${esc(a.hint)}">
        <span class="demo-btn-top"><span class="demo-role">${esc(a.role)}</span><span class="demo-dot ${esc(a.tone)}"></span></span>
        <span class="demo-email">${esc(a.email)}</span>
        <span class="demo-scope">${esc(a.scope)}</span>
      </button>`).join("");
    grid.querySelectorAll(".demo-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        grid.querySelectorAll(".demo-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        $("login-email").value = btn.dataset.email;
        $("login-password").value = "";
        $("login-password").focus();
        $("login-error").classList.add("hidden");
        const hint = $("demo-hint");
        hint.textContent = "Demo password for " + btn.dataset.email + ": " + btn.dataset.hint + " — type it and click Sign in.";
        hint.classList.remove("hidden");
      });
    });
  }

  function resetSessionState() {
    state.user = null;
    state.perms = {};
    state.canEditGrades = false;
    state.depts = [];
    state.masterDepts = [];
    state.masterCourses = [];
    state.masterDept = "";
    state.page = 1;
    state.total = 0;
    state.breaches = 0;
    state.students = [];
    state.rbac = null;
    state.dirty.clear();
    ["stu-search", "stu-dept-filter", "grade-stu-filter", "grade-course-filter", "audit-decision-filter", "audit-role-filter"].forEach((id) => {
      const el = $(id);
      if (el) el.value = "";
    });
    $("student-modal")?.classList.add("hidden");
    $("grade-modal")?.classList.add("hidden");
    $("global-toast")?.classList.add("hidden");
  }

  function showLogin() {
    resetSessionState();
    $("app-view").classList.add("hidden");
    $("login-view").classList.remove("hidden");
    $("login-password").value = "";
  }

  function showApp(user) {
    resetSessionState();
    state.user = user;
    setPerms(user.perms);
    $("login-view").classList.add("hidden");
    $("app-view").classList.remove("hidden");
    $("role-stamp").textContent = user.role;
    $("role-stamp").className = "stamp " + roleCls(user.role);
    $("user-name-label").textContent = user.name;
    $("user-email-label").textContent = user.email;
    $("ledger-role-tag").textContent = user.role;
    $("ledger-role-tag").className = "stamp " + roleCls(user.role);
    applyRoleChrome();
    switchTab("dashboard");
  }

  async function onLogin(e) {
    e.preventDefault();
    const errEl = $("login-error");
    errEl.classList.add("hidden");
    $("login-submit").disabled = true;
    try {
      const data = await api("/api/login", { method: "POST", body: { email: $("login-email").value.trim(), password: $("login-password").value } });
      const u = normUser(data);
      if (!u) throw new Error("Invalid server login response.");
      $("demo-hint").classList.add("hidden");
      showApp(u);
    } catch (err) {
      errEl.textContent = "HTTP " + (err.status || 401) + " — " + err.message;
      errEl.classList.remove("hidden");
      $("login-password").focus();
    } finally { $("login-submit").disabled = false; }
  }

  async function exportCsv() {
    if (!canExportCsv()) return;
    try {
      const res = await fetch("/api/export.csv", { credentials: "same-origin" });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || j.detail || ("HTTP " + res.status));
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url; a.download = "ums_students_export.csv";
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      toast("CSV exported (passwords and hashes excluded).", "allow");
    } catch (err) { toast("Export blocked — " + err.message, "deny"); }
  }

  async function switchTab(tab) {
    if (!isTabAllowed(tab)) tab = "dashboard";
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle("active", on); b.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("hidden", p.id !== "tab-" + tab));
    if (tab === "dashboard") await loadDashboard();
    else if (tab === "students") await loadStudents();
    else if (tab === "master-data") await loadMasterData();
    else if (tab === "grades") await loadGrades();
    else if (tab === "rbac") await loadRbac();
    else if (tab === "audit") await loadAudit();
  }

  async function loadDeptsCache() {
    if (!canViewCatalog()) return;
    try {
      const d = await api("/api/master-data");
      state.depts = (d.departments || []).map((x) => ({ code: x.code || x.dept_code || "", name: x.name || x.title || x.code || "" }));
      const sel = $("stu-dept-filter"), msel = $("f-stu-dept"), prev = sel.value;
      sel.innerHTML = '<option value="">All Departments</option>' + state.depts.map((x) => `<option value="${esc(x.code)}">${esc(x.code)} — ${esc(x.name)}</option>`).join("");
      sel.value = prev;
      msel.innerHTML = state.depts.map((x) => `<option value="${esc(x.code)}">${esc(x.code)} — ${esc(x.name)}</option>`).join("");
    } catch (_) {}
  }

  async function loadDashboard() {
    try {
      const d = await api("/api/dashboard");
      if (d.permissions) setPerms(d.permissions);
      applyRoleChrome();

      const st = d.stats || {};
      const depts = Number(st.departments ?? 5);
      const courses = Number(st.courses ?? 12);
      const total = Number(st.students ?? 0);
      const avgGpa = st.avg_gpa !== null && st.avg_gpa !== undefined ? Number(st.avg_gpa) : 0;
      const allowCnt = Number(st.allow_count ?? d.security_summary?.allow_count ?? 0);
      const denyCnt = Number(st.deny_count ?? d.security_summary?.deny_count ?? 0);
      const breaches = Number(st.unauthorized_breaches ?? d.security_summary?.breach_count ?? 0);
      updateTicker(total || undefined, breaches);

      let kpis;
      if (isStudent()) {
        const prof = d.my_profile;
        const gsum = d.my_grade_summary || {};
        kpis = [
          ["I.", prof ? prof.roll_no : "—", "My Record", prof ? (prof.dept_code + " · Year " + prof.year + " · GPA " + Number(prof.gpa).toFixed(2)) : "Profile access restricted", "top-cobalt"],
          ["II.", gsum.course_count ?? 0, "Enrolled Courses", gsum.avg_marks !== null && gsum.avg_marks !== undefined ? ("Avg marks " + Number(gsum.avg_marks).toFixed(1)) : "No marks posted", "top-emerald"],
          ["III.", depts, "Departments", courses + " registered courses", "top-amber"],
        ];
      } else if (isGuest()) {
        kpis = [
          ["I.", depts, "Departments", "Academic units", "top-cobalt"],
          ["II.", courses, "Registered Courses", "Public catalog", "top-amber"],
          ["III.", "Public", "Access Scope", "Catalog & aggregates only", "top-emerald"],
        ];
      } else {
        kpis = [
          ["I.", total, "Master Records", "SQLite student registry", "top-cobalt"],
          ["II.", depts, "Departments", courses + " registered courses", "top-amber"],
          ["III.", avgGpa ? avgGpa.toFixed(2) : "—", "Mean GPA", "Academic average", "top-emerald"],
        ];
        if (canViewAudit()) {
          kpis.push(["IV.", breaches, "Unauthorized Breaches", denyCnt + " denied · " + allowCnt + " allowed", breaches === 0 ? "top-emerald" : "top-vermilion"]);
        }
      }
      $("kpi-strip").classList.toggle("three-col", kpis.length === 3);
      $("kpi-strip").innerHTML = kpis
        .map(([r, v, c, sub, t]) => `<article class="kpi-card ${t}"><span class="kpi-roman">${r}</span><div class="kpi-num">${esc(v)}</div><div class="kpi-caption">${esc(c)}</div><div class="kpi-sub">${esc(sub)}</div></article>`)
        .join("");

      const deptRows = d.department_breakdown || [];
      if (Array.isArray(deptRows) && deptRows.length) {
        const mx = Math.max(1, ...deptRows.map((x) => Number(x.count ?? 0)));
        const cols = ["", "emerald", "amber", "vermilion", ""];
        $("dept-bars").innerHTML = deptRows.map((x, i) => {
          const n = Number(x.count ?? 0);
          return `<div class="bar-row"><div class="bar-meta"><span>${esc(x.code || "")}${x.name ? " — " + esc(x.name) : ""}</span><strong>${esc(n)}</strong></div><div class="bar-track"><div class="bar-fill ${cols[i % 5]}" style="width:${Math.round(n / mx * 100)}%"></div></div></div>`;
        }).join("");
      } else {
        $("dept-bars").innerHTML = `<div class="empty-state">${esc(depts)} departments · ${esc(courses)} courses active.</div>`;
      }

      if (canViewAudit()) {
        $("security-seal-box").innerHTML = `
          <div class="seal-row"><span>ALLOW EVENTS</span><strong style="color:var(--emerald)">${esc(allowCnt)}</strong></div>
          <div class="seal-row"><span>DENY (401/403)</span><strong style="color:var(--vermilion)">${esc(denyCnt)}</strong></div>
          <div class="seal-row"><span>PASSWORD HASH</span><span class="stamp stamp-ink">PBKDF2</span></div>
          <div class="seal-row"><span>AUDIT STATUS</span><span class="stamp ${breaches === 0 ? "stamp-emerald" : "stamp-vermilion"} stamp-tilt">${breaches === 0 ? "0 BREACHES" : breaches + " BREACHES"}</span></div>`;
      } else {
        $("security-seal-box").innerHTML = "";
      }

      if (canViewRbac()) {
        const entries = Object.entries(d.permissions || state.perms || {});
        $("dashboard-rbac-ledger").innerHTML = entries.length
          ? `<table class="ledger-table"><thead><tr><th>Permission Code</th><th>Status</th></tr></thead><tbody>${entries.map(([k, v]) => `<tr><td class="roll-cell">${esc(k)}</td><td><span class="stamp ${v ? "stamp-emerald" : "stamp-vermilion"} stamp-tilt">${v ? "ALLOW" : "DENY"}</span></td></tr>`).join("")}</tbody></table>`
          : `<div class="empty-state">Server enforces RBAC on every endpoint. Open <strong>05 RBAC Matrix</strong> to edit live permissions.</div>`;
      } else {
        $("dashboard-rbac-ledger").innerHTML = "";
      }
      if (canBrowseAllStudents() && !state.depts.length) await loadDeptsCache();
    } catch (err) {
      $("kpi-strip").innerHTML = ""; $("dept-bars").innerHTML = "";
      renderDenied("dashboard-rbac-ledger", err);
    }
  }

  async function loadStudents() {
    applyRoleChrome();
    const canModify = canModifyStudents();
    const stuMode = isStudent();
    if (!stuMode && !state.depts.length && canViewCatalog()) await loadDeptsCache();

    const q = new URLSearchParams({ page: String(state.page), limit: String(state.limit) });
    if (!stuMode) {
      if ($("stu-search").value.trim()) q.set("search", $("stu-search").value.trim());
      if ($("stu-dept-filter").value) q.set(SCHEMA.deptKey, $("stu-dept-filter").value);
    }
    try {
      const d = await api("/api/students?" + q.toString());
      const rows = (d.students || d.items || []).map(normStu);
      state.students = rows;
      const total = Number(d.total ?? rows.length);
      const pages = Math.max(1, Number(d.pages ?? Math.ceil(total / state.limit)));
      $("sheet-counter").textContent = "SHEET " + pad2(state.page) + " / " + pad2(pages);
      $("students-range").textContent = "Showing " + rows.length + " of " + total;
      $("pg-prev").disabled = state.page <= 1; $("pg-next").disabled = state.page >= pages;
      if (!rows.length) { $("students-table-wrap").innerHTML = '<div class="empty-state">No matching students found.</div>'; return; }
      const is10 = rows.some((r) => r.gpa > 4.2) || SCHEMA.gpaScale === 10;
      const actionHead = canModify ? "<th>Actions</th>" : "";
      $("students-table-wrap").innerHTML = `
        <table class="ledger-table">
          <thead><tr><th>Roll No.</th><th>Full Name</th><th>Email</th><th>Dept</th><th>Program</th><th class="center">Year</th><th>GPA</th>${actionHead}</tr></thead>
          <tbody>${rows.map((s, i) => {
            const gCls = is10 ? (s.gpa >= 8.5 ? "high" : s.gpa >= 7 ? "mid" : s.gpa >= 5.5 ? "warn" : "low") : (s.gpa >= 3.4 ? "high" : s.gpa >= 2.6 ? "mid" : s.gpa >= 2 ? "warn" : "low");
            const actionCell = canModify
              ? `<td class="nowrap"><div class="btn-group"><button type="button" class="btn btn-outline btn-xs" data-ed="${i}">Edit</button><button type="button" class="btn btn-vermilion-outline btn-xs" data-dl="${esc(s.routeId)}" data-rl="${esc(s.roll)}">Del</button></div></td>`
              : "";
            return `<tr><td class="roll-cell">${esc(s.roll)}</td><td class="nowrap"><strong>${esc(s.name)}</strong></td><td class="mono muted nowrap">${esc(s.email)}</td><td class="mono nowrap">${esc(s.dept)}</td><td class="nowrap">${esc(s.program || "—")}</td><td class="mono center">${esc(s.year)}</td><td class="nowrap"><span class="gpa-pill"><span class="gpa-dot ${gCls}"></span>${s.gpa.toFixed(2)}</span></td>${actionCell}</tr>`;
          }).join("")}</tbody>
        </table>`;
      if (canModify) {
        $("students-table-wrap").querySelectorAll("[data-ed]").forEach((b) => b.addEventListener("click", () => openStuModal("edit", state.students[Number(b.dataset.ed)])));
        $("students-table-wrap").querySelectorAll("[data-dl]").forEach((b) => b.addEventListener("click", async () => {
          if (!confirm("Delete student " + b.dataset.rl + "?")) return;
          try { await api("/api/students/" + encodeURIComponent(b.dataset.dl), { method: "DELETE" }); toast("Deleted " + b.dataset.rl); await loadStudents(); }
          catch (err) { toast("Delete denied — " + err.message, "deny"); }
        }));
      }
    } catch (err) {
      $("sheet-counter").textContent = "SHEET -- / --"; $("students-range").textContent = "";
      renderDenied("students-table-wrap", err);
    }
  }

  function openStuModal(mode, s = null) {
    if (!canModifyStudents()) return;
    $("stu-mode").value = mode; $("stu-route-id").value = s ? s.routeId : "";
    $("student-modal-title").textContent = mode === "edit" ? ("Edit — " + s.roll) : "Add Student Record";
    $("f-stu-name").value = s ? s.name : "";
    $("f-stu-email").value = s ? s.email : "";
    $("f-stu-email").disabled = mode === "edit";
    $("f-stu-dept").value = s ? s.dept : (state.depts[0]?.code || "CSE");
    $("f-stu-program").value = s ? (s.program || "B.E. " + s.dept) : "B.E. CSE";
    $("f-stu-year").value = s ? s.year : 1;
    $("f-stu-gpa").value = s ? s.gpa.toFixed(2) : "8.00";
    $("stu-modal-err").classList.add("hidden");
    $("student-modal").classList.remove("hidden");
    $("f-stu-name").focus();
  }

  async function saveStudent(e) {
    e.preventDefault();
    if (!canModifyStudents()) return;
    const errEl = $("stu-modal-err"); errEl.classList.add("hidden");
    const mode = $("stu-mode").value, rid = $("stu-route-id").value;
    const fullName = $("f-stu-name").value.trim();
    const email = $("f-stu-email").value.trim();
    const year = Number($("f-stu-year").value);
    const gpa = Number($("f-stu-gpa").value);
    if (!fullName) { errEl.textContent = "Enter student full name."; errEl.classList.remove("hidden"); return; }
    if (mode === "create" && !email.includes("@")) { errEl.textContent = "Enter a valid university email."; errEl.classList.remove("hidden"); return; }
    if (!Number.isInteger(year) || year < 1 || year > 5) { errEl.textContent = "Year must be a whole number between 1 and 5."; errEl.classList.remove("hidden"); return; }
    if (!Number.isFinite(gpa) || gpa < 0 || gpa > 10) { errEl.textContent = "GPA must be between 0 and 10."; errEl.classList.remove("hidden"); return; }
    const payload = {
      full_name: fullName,
      dept_code: $("f-stu-dept").value,
      program: $("f-stu-program").value.trim(),
      year,
      gpa
    };
    if (mode === "create") payload.email = email;
    try {
      if (mode === "create") { await api("/api/students", { method: "POST", body: payload }); toast("Student record added."); }
      else { await api("/api/students/" + encodeURIComponent(rid), { method: "PUT", body: payload }); toast("Student record updated."); }
      $("student-modal").classList.add("hidden"); await loadStudents();
    } catch (err) { errEl.textContent = "HTTP " + (err.status || 400) + " — " + err.message; errEl.classList.remove("hidden"); }
  }

  function renderMasterDataView() {
    const depts = state.masterDepts || [];
    const courses = state.masterCourses || [];
    const active = state.masterDept || "";
    const filtered = active
      ? courses.filter((c) => (c.dept_code || c.department_code || "") === active)
      : courses;
    const allowJump = canBrowseAllStudents();

    $("departments-grid").innerHTML = depts.map((x) => {
      const code = x.code || x.dept_code || "";
      const name = x.name || x.title || code;
      const cCnt = x.course_count ?? courses.filter((c) => (c.dept_code || c.department_code || "") === code).length;
      const sCnt = x.student_count ?? "—";
      const isActive = active === code;
      const jumpBtn = allowJump
        ? `<div class="dept-card-actions"><button type="button" class="btn btn-outline btn-xs" data-view-stu="${esc(code)}">View Students →</button></div>`
        : "";
      return `<article class="dept-card${isActive ? " active" : ""}" role="button" tabindex="0" aria-pressed="${isActive ? "true" : "false"}" aria-label="Filter courses for ${esc(name)}" data-dept-card="${esc(code)}">
          <div class="dept-card-top">
            <span class="stamp stamp-cobalt">${esc(code)}</span>
            <span class="mono-tiny ${isActive ? "" : "muted"}">${isActive ? "ACTIVE ✓" : "FILTER →"}</span>
          </div>
          <h3 class="dept-name">${esc(name)}</h3>
          <div class="dept-meta">HOD: ${esc(x.head_name || x.head || "—")}</div>
          <div class="dept-meta">${esc(x.building || x.location || "Main Campus")}</div>
          <div class="dept-stats"><span>${esc(cCnt)} ${Number(cCnt) === 1 ? "COURSE" : "COURSES"}</span><span>${esc(sCnt)} ${Number(sCnt) === 1 ? "STUDENT" : "STUDENTS"}</span></div>
          ${jumpBtn}
        </article>`;
    }).join("");

    $("courses-count-tag").textContent = (active ? active + " · " : "") + filtered.length + (filtered.length === 1 ? " COURSE" : " COURSES");
    const activeDeptObj = depts.find((x) => (x.code || x.dept_code || "") === active);
    const bar = active ? `<div class="dept-filter-bar">
        <span class="mono-tiny">Filtered: <strong>${esc(active)}</strong>${activeDeptObj ? " — " + esc(activeDeptObj.name || activeDeptObj.title || "") : ""}</span>
        <div class="btn-group">
          ${allowJump ? `<button type="button" class="btn btn-cobalt btn-xs" data-view-stu="${esc(active)}">View Students →</button>` : ""}
          <button type="button" class="btn btn-outline btn-xs" id="md-clear-dept">Show All</button>
        </div>
      </div>` : "";
    const table = filtered.length
      ? `<table class="ledger-table"><thead><tr><th>Code</th><th>Course Title</th><th>Dept</th><th class="center">Credits</th></tr></thead><tbody>${filtered.map((c) => `<tr><td class="roll-cell">${esc(c.code || c.course_code || "")}</td><td><strong>${esc(c.title || c.name || "")}</strong></td><td class="mono">${esc(c.dept_code || c.department_code || "")}</td><td class="mono center">${esc(c.credits ?? "—")}</td></tr>`).join("")}</tbody></table>`
      : `<div class="empty-state">No courses registered for ${esc(active)}.</div>`;
    $("courses-table-wrap").innerHTML = bar + table;

    const toggleDept = (code) => {
      state.masterDept = state.masterDept === code ? "" : code;
      renderMasterDataView();
    };
    const jumpToStudents = async (code) => {
      if (!canBrowseAllStudents()) return;
      if (!state.depts.length) {
        state.depts = depts.map((x) => ({ code: x.code || x.dept_code || "", name: x.name || x.title || x.code || "" }));
      }
      const sel = $("stu-dept-filter");
      if (sel && sel.options.length <= 1) {
        sel.innerHTML = '<option value="">All Departments</option>' + state.depts.map((x) => `<option value="${esc(x.code)}">${esc(x.code)} — ${esc(x.name)}</option>`).join("");
      }
      $("stu-search").value = "";
      $("stu-dept-filter").value = code;
      state.page = 1;
      await switchTab("students");
    };

    $("departments-grid").querySelectorAll("[data-dept-card]").forEach((card) => {
      card.addEventListener("click", (e) => { if (!e.target.closest("[data-view-stu]")) toggleDept(card.dataset.deptCard); });
      card.addEventListener("keydown", (e) => {
        if (e.target.closest("[data-view-stu]")) return;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleDept(card.dataset.deptCard); }
      });
    });
    if (allowJump) {
      document.querySelectorAll("#tab-master-data [data-view-stu]").forEach((btn) => {
        btn.addEventListener("click", (e) => { e.stopPropagation(); jumpToStudents(btn.dataset.viewStu); });
      });
    }
    const clr = $("md-clear-dept");
    if (clr) clr.addEventListener("click", () => { state.masterDept = ""; renderMasterDataView(); });
  }

  async function loadMasterData() {
    try {
      const d = await api("/api/master-data");
      state.masterDepts = d.departments || [];
      state.masterCourses = d.courses || [];
      if (state.masterDept && !state.masterDepts.some((x) => (x.code || x.dept_code || "") === state.masterDept)) {
        state.masterDept = "";
      }
      renderMasterDataView();
    } catch (err) { $("departments-grid").innerHTML = ""; renderDenied("courses-table-wrap", err); }
  }

  async function loadGrades() {
    applyRoleChrome();
    const stuF = isStudent() ? "" : $("grade-stu-filter").value.trim().toLowerCase();
    const courseF = $("grade-course-filter").value.trim().toLowerCase();
    try {
      const d = await api("/api/grades");
      const canEdit = d.can_edit !== undefined ? Boolean(d.can_edit) : canEditGradesPerm();
      state.canEditGrades = canEdit;

      let rows = (d.grades || d.items || []).map(normGrade);
      if (stuF) rows = rows.filter((g) => g.studentId.toLowerCase().includes(stuF) || g.roll.toLowerCase().includes(stuF) || g.name.toLowerCase().includes(stuF));
      if (courseF) rows = rows.filter((g) => g.course.toLowerCase().includes(courseF) || g.title.toLowerCase().includes(courseF));
      if (!rows.length) { $("grades-table-wrap").innerHTML = '<div class="empty-state">No grade records found.</div>'; return; }

      const byStudent = new Map();
      rows.forEach((g, idx) => {
        g._idx = idx;
        if (!byStudent.has(g.studentId)) byStudent.set(g.studentId, []);
        byStudent.get(g.studentId).push(g);
      });

      const groups = Array.from(byStudent.entries()).sort(([a], [b]) => {
        const na = Number(a), nb = Number(b);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return a.localeCompare(b, undefined, { numeric: true });
      });

      $("grades-table-wrap").innerHTML = `
        <table class="ledger-table">
          <thead><tr><th style="width:140px">Roll No.</th><th>Courses (Marks · Grade · Updated)</th><th class="center" style="width:105px">Avg</th></tr></thead>
          <tbody>${groups.map(([, items]) => {
            items.sort((a, b) => a.course.localeCompare(b.course, undefined, { numeric: true }));
            const avg = items.reduce((s, x) => s + x.score, 0) / items.length;
            const at = scoreTone(avg);
            const sname = items[0].name;
            return `<tr>
              <td class="roll-cell" style="vertical-align:top">
                <div style="font-size:.92rem">${esc(items[0].roll)}</div>
                ${sname ? `<div class="muted" style="font-weight:400;margin-top:2px">${esc(sname)}</div>` : ""}
                <div class="mono-tiny muted" style="margin-top:4px">${items.length} ${items.length === 1 ? "COURSE" : "COURSES"}</div>
              </td>
              <td style="padding:6px 12px">
                <div class="course-stack">${items.map((g) => {
                  const pct = Math.max(0, Math.min(100, g.score)), t = scoreTone(pct);
                  const editCell = canEdit
                    ? `<div style="text-align:right"><button type="button" class="btn btn-outline btn-xs" data-gr="${g._idx}">Edit</button></div>`
                    : "";
                  return `<div class="course-row${canEdit ? "" : " no-action"}">
                    <div><strong class="mono">${esc(g.course)}</strong>${g.title ? `<div class="muted" style="font-size:.7rem">${esc(g.title)}</div>` : ""}</div>
                    <div class="marks-cell"><div class="marks-bar"><div class="marks-fill ${t}" style="width:${pct}%"></div></div><span class="marks-num">${pct.toFixed(1)}</span></div>
                    <div style="text-align:center"><span class="stamp stamp-${t}">${esc(g.letter)}</span></div>
                    <div class="course-meta">${esc(g.updatedBy)}${g.updatedAt ? `<br><span>${esc(g.updatedAt)}</span>` : ""}</div>
                    ${editCell}
                  </div>`;
                }).join("")}</div>
              </td>
              <td class="center" style="vertical-align:top">
                <div class="avg-num">${avg.toFixed(1)}</div>
                <span class="stamp stamp-${at}">${esc(scoreLetter(avg))}</span>
              </td>
            </tr>`;
          }).join("")}</tbody>
        </table>`;

      if (canEdit) {
        $("grades-table-wrap").querySelectorAll("[data-gr]").forEach((b) => {
          const g = rows[Number(b.dataset.gr)];
          b.addEventListener("click", () => {
            $("g-id").value = g.id; $("g-stu-id").value = g.studentId; $("g-course-code").value = g.course;
            $("g-summary").textContent = g.roll + (g.name ? " (" + g.name + ")" : "") + " · " + g.course + (g.title ? " — " + g.title : "");
            $("g-score").value = g.score; $("grade-modal-err").classList.add("hidden");
            previewGrade(g.score); $("grade-modal").classList.remove("hidden"); $("g-score").focus();
          });
        });
      }
    } catch (err) { renderDenied("grades-table-wrap", err); }
  }

  function previewGrade(v) {
    const p = Math.max(0, Math.min(100, Number(v) || 0)), t = scoreTone(p);
    $("grade-preview").innerHTML = `<div class="marks-cell"><div class="marks-bar"><div class="marks-fill ${t}" style="width:${p}%"></div></div><span class="stamp stamp-${t}">${esc(scoreLetter(p))}</span></div>`;
  }

  async function saveGrade(e) {
    e.preventDefault();
    if (!state.canEditGrades) return;
    const errEl = $("grade-modal-err"); errEl.classList.add("hidden");
    const rawScore = $("g-score").value.trim();
    const sc = Number(rawScore);
    if (rawScore === "" || !Number.isFinite(sc) || sc < 0 || sc > 100) {
      errEl.textContent = "Enter marks between 0 and 100.";
      errEl.classList.remove("hidden");
      return;
    }
    const body = { student_id: Number($("g-stu-id").value), course_code: $("g-course-code").value.trim(), marks: sc };
    try {
      await api("/api/grades", { method: SCHEMA.gradeMethod || "POST", body });
      toast("Marks updated."); $("grade-modal").classList.add("hidden"); await loadGrades();
    } catch (err) {
      errEl.textContent = "HTTP " + (err.status || 403) + " — " + err.message; errEl.classList.remove("hidden");
    }
  }

  function updateDirty() {
    const el = $("rbac-dirty-tag"), n = state.dirty.size;
    el.textContent = n + " UNSAVED"; el.classList.toggle("hidden", n === 0);
  }

  async function loadRbac() {
    try {
      const norm = normRbac(await api("/api/rbac"));
      state.rbac = norm; state.dirty.clear(); updateDirty();
      $("rbac-table-wrap").innerHTML = `
        <table class="ledger-table">
          <thead><tr><th>Permission Code</th><th>Description</th>${norm.roles.map((r) => `<th class="center">${esc(r)}</th>`).join("")}</tr></thead>
          <tbody>${norm.perms.map((p) => `<tr><td class="roll-cell">${esc(p.code)}</td><td class="muted">${esc(p.description)}</td>${norm.roles.map((r) => {
            const on = Boolean(norm.matrix[r]?.[p.code]), lk = norm.locked.has(r + ":" + p.code);
            return `<td class="center"><label class="rbac-switch" title="${esc(r + " · " + p.code)}"><input type="checkbox" class="rbac-toggle" data-role="${esc(r)}" data-code="${esc(p.code)}" ${on ? "checked" : ""} ${lk ? "disabled" : ""} /><span class="rbac-slider"></span></label></td>`;
          }).join("")}</tr>`).join("")}</tbody>
        </table>`;
      $("rbac-table-wrap").querySelectorAll(".rbac-toggle:not(:disabled)").forEach((cb) => {
        cb.addEventListener("change", () => {
          const key = cb.dataset.role + "::" + cb.dataset.code;
          const orig = Boolean(state.rbac?.matrix?.[cb.dataset.role]?.[cb.dataset.code]);
          if (cb.checked === orig) state.dirty.delete(key);
          else state.dirty.set(key, { role: cb.dataset.role, code: cb.dataset.code, allowed: cb.checked });
          updateDirty();
        });
      });
    } catch (err) { $("rbac-dirty-tag").classList.add("hidden"); renderDenied("rbac-table-wrap", err); }
  }

  async function saveRbac() {
    if (!state.dirty.size) { toast("No unsaved RBAC changes.", "info"); return; }
    const changes = Array.from(state.dirty.values());
    $("rbac-save-btn").disabled = true;
    try {
      const res = await api("/api/rbac", { method: "POST", body: { changes } });
      if (res.permissions) setPerms(res.permissions);
      applyRoleChrome();
      toast("Saved " + changes.length + " RBAC change(s).", "allow");
      await loadRbac();
    } catch (err) {
      toast("RBAC save blocked — " + err.message, "deny");
    } finally { $("rbac-save-btn").disabled = false; }
  }

  async function loadAudit() {
    try {
      const d = await api("/api/audit");
      let rows = d.audit || d.entries || d.logs || [];
      const decF = $("audit-decision-filter").value, roleF = $("audit-role-filter").value;
      const isAllow = (e) => e.allowed === 1 || e.allowed === true || String(e.decision || "").toUpperCase() === "ALLOW";
      const allowAll = rows.filter(isAllow).length, denyAll = rows.length - allowAll;
      const breaches = Number(d.unauthorized_breaches ?? d.breach_count ?? 0);
      updateTicker(undefined, breaches);
      if (decF) rows = rows.filter((e) => (isAllow(e) ? "ALLOW" : "DENY") === decF);
      if (roleF) rows = rows.filter((e) => String(e.role || e.actor_role || "") === roleF);
      $("audit-summary-pills").innerHTML = `<span class="stamp stamp-emerald">ALLOW: ${allowAll}</span><span class="stamp stamp-vermilion">DENY: ${denyAll}</span>`;
      if (!rows.length) { $("audit-table-wrap").innerHTML = '<div class="empty-state">No matching audit entries.</div>'; return; }
      $("audit-table-wrap").innerHTML = `
        <table class="ledger-table">
          <thead><tr><th>Ref</th><th>Time</th><th>Actor</th><th>Role</th><th>Action</th><th>Decision</th></tr></thead>
          <tbody>${rows.map((e, i) => {
            const ok = isAllow(e), r = e.role || e.actor_role || "—";
            return `<tr class="${ok ? "audit-row-allow" : "audit-row-deny"}"><td class="mono">#${esc(e.id ?? (i + 1))}</td><td class="mono" style="font-size:.72rem;white-space:nowrap">${esc(e.created_at || e.timestamp || "")}</td><td class="mono" style="font-size:.74rem">${esc(e.actor || e.email || e.actor_email || "anonymous")}</td><td><span class="stamp ${roleCls(r)}">${esc(r)}</span></td><td class="mono" style="font-size:.74rem">${esc(e.action || e.permission_code || e.path || "")}</td><td><span class="stamp ${ok ? "stamp-emerald" : "stamp-vermilion"} stamp-tilt">${ok ? "ALLOW" : "DENY"}</span></td></tr>`;
          }).join("")}</tbody>
        </table>`;
    } catch (err) { $("audit-summary-pills").innerHTML = ""; renderDenied("audit-table-wrap", err); }
  }

  function wire() {
    $("login-form").addEventListener("submit", onLogin);
    $("logout-btn").addEventListener("click", async () => { await api("/api/logout", { method: "POST" }).catch(() => {}); showLogin(); });
    $("header-export-btn").addEventListener("click", exportCsv);
    $("students-export-btn").addEventListener("click", exportCsv);
    document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    $("dash-refresh-btn").addEventListener("click", loadDashboard);
    $("stu-apply-btn").addEventListener("click", () => { state.page = 1; loadStudents(); });
    $("stu-dept-filter").addEventListener("change", () => { state.page = 1; loadStudents(); });
    $("stu-clear-btn").addEventListener("click", () => { $("stu-search").value = ""; $("stu-dept-filter").value = ""; state.page = 1; loadStudents(); });
    $("stu-search").addEventListener("keydown", (e) => { if (e.key === "Enter") { state.page = 1; loadStudents(); } });
    $("pg-prev").addEventListener("click", () => { state.page = Math.max(1, state.page - 1); loadStudents(); });
    $("pg-next").addEventListener("click", () => { state.page += 1; loadStudents(); });
    $("add-student-btn").addEventListener("click", () => openStuModal("create"));
    $("student-form").addEventListener("submit", saveStudent);
    $("stu-modal-close").addEventListener("click", () => $("student-modal").classList.add("hidden"));
    $("stu-modal-cancel").addEventListener("click", () => $("student-modal").classList.add("hidden"));
    $("student-modal").addEventListener("click", (e) => { if (e.target === $("student-modal")) $("student-modal").classList.add("hidden"); });
    $("grade-apply-btn").addEventListener("click", loadGrades);
    $("grade-stu-filter").addEventListener("keydown", (e) => { if (e.key === "Enter") loadGrades(); });
    $("grade-course-filter").addEventListener("keydown", (e) => { if (e.key === "Enter") loadGrades(); });
    $("grade-clear-btn").addEventListener("click", () => { $("grade-stu-filter").value = ""; $("grade-course-filter").value = ""; loadGrades(); });
    $("grade-form").addEventListener("submit", saveGrade);
    $("g-score").addEventListener("input", (e) => previewGrade(e.target.value));
    $("grade-modal-close").addEventListener("click", () => $("grade-modal").classList.add("hidden"));
    $("grade-modal-cancel").addEventListener("click", () => $("grade-modal").classList.add("hidden"));
    $("grade-modal").addEventListener("click", (e) => { if (e.target === $("grade-modal")) $("grade-modal").classList.add("hidden"); });
    $("rbac-refresh-btn").addEventListener("click", loadRbac);
    $("rbac-save-btn").addEventListener("click", saveRbac);
    $("audit-refresh-btn").addEventListener("click", loadAudit);
    $("audit-decision-filter").addEventListener("change", loadAudit);
    $("audit-role-filter").addEventListener("change", loadAudit);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { $("student-modal").classList.add("hidden"); $("grade-modal").classList.add("hidden"); } });
  }

  async function init() {
    if (new URLSearchParams(window.location.search).get("embed") === "1") document.body.classList.add("embed-mode");
    renderDemoButtons(); wire();
    try { const u = normUser(await api("/api/me")); u ? showApp(u) : showLogin(); }
    catch (_) { showLogin(); }
  }
  init();
})();
