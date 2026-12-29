import { PROGRAMS, DEPARTMENTS } from "./data.js";

const state = { user: null, page: 1, limit: 10, search: "", totalStudents: 0, lastStudents: [] };
const $ = (id) => document.getElementById(id);
const ROLES = ["Admin", "Faculty", "Student", "Guest"];

async function api(path, opts = {}) {
  const { headers, ...rest } = opts;
  const res = await fetch(path, {
    credentials: "same-origin",
    ...rest,
    headers: { "Content-Type": "application/json", ...(headers || {}) },
  });
  const ct = res.headers.get("content-type") || "";
  const data = ct.includes("json") ? await res.json() : await res.text();
  if (!res.ok) throw new Error((data && data.error) || ("Request failed (" + res.status + ")"));
  return data;
}
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg) {
  let el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; document.body.appendChild(el); }
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.style.display = "none"), 2400);
}
function showLogin() {
  $("loginView").classList.remove("hidden");
  $("appView").classList.add("hidden");
}
function showApp() {
  $("loginView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("userName").textContent = state.user.name;
  $("roleBadge").textContent = state.user.role.toUpperCase();
}
async function login(email, password) {
  const errEl = $("loginError");
  errEl.textContent = "";
  try {
    const res = await api("/api/login", { method: "POST", body: JSON.stringify({ email, password }) });
    state.user = res;
    showApp();
    await loadDashboard();
    await loadStudents();
    toast("Signed in as " + res.role);
  } catch (e) {
    errEl.textContent = e.message;
  }
}
async function checkSession() {
  try {
    const me = await api("/api/me");
    if (me.authenticated) {
      state.user = me;
      showApp();
      await loadDashboard();
      await loadStudents();
    } else showLogin();
  } catch { showLogin(); }
}

function renderMatrix(el, rows, editable) {
  const perms = [];
  const seen = new Set();
  const map = {};
  rows.forEach((r) => {
    if (!seen.has(r.code)) { seen.add(r.code); perms.push({ code: r.code, description: r.description, scope: r.scope }); }
    map[r.role + "|" + r.code] = !!r.allowed;
  });
  let html = '<table class="matrix"><thead><tr><th>Permission</th>';
  ROLES.forEach((r) => (html += `<th>${r}</th>`));
  html += "</tr></thead><tbody>";
  perms.forEach((p) => {
    html += `<tr><td><strong>${esc(p.description)}</strong><div class="muted" style="font-size:10px">${esc(p.code)} · ${esc(p.scope)}</div></td>`;
    ROLES.forEach((r) => {
      const on = !!map[r + "|" + p.code];
      if (editable) html += `<td><input type="checkbox" data-role="${r}" data-code="${p.code}" ${on ? "checked" : ""}/></td>`;
      else html += `<td class="${on ? "allow" : "deny"}">${on ? "ALLOW" : "DENY"}</td>`;
    });
    html += "</tr>";
  });
  html += "</tbody></table>";
  el.innerHTML = html;
}
async function loadDashboard() {
  try {
    const data = await api("/api/dashboard");
    $("statStudents").textContent = data.stats.students + "+";
    $("statCourses").textContent = data.stats.courses;
    $("statDepts").textContent = data.stats.departments;
    $("statGrades").textContent = data.stats.grades;
    $("statBreaches").textContent = data.stats.unauthorized_breaches;
    renderMatrix($("dashboardMatrix"), data.matrix, false);
  } catch (e) { /* ignore */ }
}
async function loadStudents() {
  const wrap = $("studentsTableWrap");
  try {
    const data = await api(`/api/students?q=${encodeURIComponent(state.search)}&page=${state.page}&limit=${state.limit}`);
    state.totalStudents = data.total;
    state.lastStudents = data.students;
    const pages = Math.max(1, Math.ceil(data.total / state.limit));
    if (state.page > pages) state.page = pages;
    $("pageInfo").textContent = `${data.total} records · page ${state.page}/${pages}`;
    if (!data.students.length) { wrap.innerHTML = '<div class="muted" style="padding:12px">No records found.</div>'; return; }
    const canModify = state.user.role === "Admin";
    let html = '<div class="table-scroll"><table><thead><tr><th>ID</th><th>Roll No</th><th>Name</th><th>Email</th><th>Dept</th><th>Program</th><th>Year</th><th>GPA</th><th>Actions</th></tr></thead><tbody>';
    data.students.forEach((s) => {
      html += `<tr><td>${s.student_id}</td><td>${esc(s.roll_no)}</td><td>${esc(s.full_name)}</td><td>${esc(s.email)}</td>
        <td>${esc(s.dept_code)}</td><td>${esc(s.program)}</td><td>${s.year}</td><td>${Number(s.gpa).toFixed(2)}</td>
        <td>${canModify ? `<button class="btn small gold" onclick="openEdit(${s.student_id})">Edit</button> <button class="btn small danger" onclick="deleteStudent(${s.student_id})">Del</button>` : '<span class="muted">read-only</span>'}</td></tr>`;
    });
    html += "</tbody></table></div>";
    wrap.innerHTML = html;
    $("addStudentBtn").style.display = canModify ? "inline-block" : "none";
  } catch (e) {
    wrap.innerHTML = `<div class="card" style="border-color:rgba(239,68,68,.45);background:rgba(239,68,68,.12);padding:14px"><strong>${esc(e.message)}</strong></div>`;
    $("pageInfo").textContent = "0 rows";
  }
}
window.openEdit = async function (id) {
  try {
    const s = state.lastStudents.find((x) => x.student_id === id);
    if (!s) return toast("Student not found in current view");
    $("modalTitle").textContent = "Edit Student #" + id;
    $("editStudentId").value = id;
    $("fName").value = s.full_name;
    $("fEmail").value = s.email;
    $("fEmail").disabled = true;
    $("fDept").value = s.dept_code || "CSE";
    $("fProgram").value = s.program;
    $("fYear").value = s.year;
    $("fGpa").value = s.gpa;
    $("modal").classList.remove("hidden");
  } catch (e) { toast(e.message); }
};
window.deleteStudent = async function (id) {
  if (!confirm("Delete master record #" + id + "?")) return;
  try {
    await api(`/api/students/${id}`, { method: "DELETE" });
    toast("Deleted record #" + id);
    await loadStudents();
    await loadDashboard();
  } catch (e) { toast(e.message); }
};
async function loadMasterData() {
  try {
    const data = await api("/api/master-data");
    let dHtml = '<table><thead><tr><th>Code</th><th>Department</th><th>Head</th></tr></thead><tbody>';
    data.departments.forEach((d) => (dHtml += `<tr><td>${esc(d.code)}</td><td>${esc(d.name)}</td><td>${esc(d.head)}</td></tr>`));
    dHtml += "</tbody></table>";
    $("deptsWrap").innerHTML = dHtml;
    let cHtml = '<table><thead><tr><th>Code</th><th>Course Title</th><th>Credits</th><th>Dept</th></tr></thead><tbody>';
    data.courses.forEach((c) => (cHtml += `<tr><td>${esc(c.code)}</td><td>${esc(c.title)}</td><td>${c.credits}</td><td>${esc(c.dept_code)}</td></tr>`));
    cHtml += "</tbody></table>";
    $("coursesWrap").innerHTML = cHtml;
  } catch (e) {
    $("deptsWrap").innerHTML = `<div class="card" style="border-color:rgba(239,68,68,.45);background:rgba(239,68,68,.12);padding:12px">${esc(e.message)}</div>`;
    $("coursesWrap").innerHTML = "";
  }
}
async function loadGrades() {
  try {
    const data = await api("/api/grades");
    if (!data.grades.length) { $("gradesWrap").innerHTML = '<div class="muted">No grades visible for your role.</div>'; return; }
    let html = '<div class="table-scroll"><table><thead><tr><th>Grade ID</th><th>Student ID</th><th>Course</th><th>Marks</th><th>Updated By</th><th>Updated At</th><th>Action</th></tr></thead><tbody>';
    data.grades.forEach((g) => {
      html += `<tr><td>${g.grade_id}</td><td>${g.student_id}</td><td>${esc(g.course_code)}</td><td>${g.marks}</td><td>${esc(g.updated_by)}</td><td>${esc(g.updated_at)}</td>
      <td>${data.can_edit ? `<button class="btn small gold" onclick="editGrade(${g.student_id}, '${esc(g.course_code)}', ${g.marks})">Edit</button>` : '<span class="muted">read-only</span>'}</td></tr>`;
    });
    html += "</tbody></table></div>";
    $("gradesWrap").innerHTML = html;
  } catch (e) {
    $("gradesWrap").innerHTML = `<div class="card" style="border-color:rgba(239,68,68,.45);background:rgba(239,68,68,.12);padding:12px">${esc(e.message)}</div>`;
  }
}
window.editGrade = async function (studentId, courseCode, currentMarks) {
  const val = prompt(`Marks (0-100) for Student #${studentId} · ${courseCode}:`, currentMarks);
  if (val === null) return;
  const marks = Number(val);
  if (!isFinite(marks) || marks < 0 || marks > 100) return toast("Invalid marks (0-100)");
  try {
    await api("/api/grades", { method: "POST", body: JSON.stringify({ student_id: studentId, course_code: courseCode, marks }) });
    toast("Grade updated");
    await loadGrades();
  } catch (e) { toast(e.message); }
};
async function loadRbac() {
  try {
    const data = await api("/api/rbac");
    renderMatrix($("rbacEditor"), data.matrix, true);
    $("saveRbacBtn").style.display = state.user.role === "Admin" ? "inline-block" : "none";
  } catch (e) {
    $("rbacEditor").innerHTML = `<div class="card" style="border-color:rgba(239,68,68,.45);background:rgba(239,68,68,.12);padding:12px">${esc(e.message)}</div>`;
    $("saveRbacBtn").style.display = "none";
  }
}
async function saveRbac() {
  const inputs = Array.from(document.querySelectorAll("#rbacEditor input[type=checkbox]"));
  const changes = inputs.map((inp) => ({ role: inp.dataset.role, code: inp.dataset.code, allowed: inp.checked }));
  try {
    await api("/api/rbac", { method: "POST", body: JSON.stringify({ changes }) });
    toast("RBAC matrix saved");
    await loadDashboard();
    await loadRbac();
  } catch (e) { toast(e.message); }
}
async function loadAudit() {
  try {
    const data = await api("/api/audit");
    let html = '<div class="table-scroll"><table><thead><tr><th>ID</th><th>Role</th><th>Actor</th><th>Action</th><th>Decision</th><th>Time</th></tr></thead><tbody>';
    data.audit.forEach((a) => {
      html += `<tr><td>${a.id}</td><td>${esc(a.actor_role)}</td><td>${esc(a.actor)}</td><td>${esc(a.action)}</td><td>${a.allowed ? '<span class="pill-ok">ALLOW</span>' : '<span class="pill-deny">DENY</span>'}</td><td>${esc(a.created_at)}</td></tr>`;
    });
    html += "</tbody></table></div>";
    $("auditWrap").innerHTML = html;
  } catch (e) {
    $("auditWrap").innerHTML = `<div class="card" style="border-color:rgba(239,68,68,.45);background:rgba(239,68,68,.12);padding:12px">${esc(e.message)}</div>`;
  }
}
function bindUI() {
  $("loginForm").addEventListener("submit", (e) => { e.preventDefault(); login($("email").value.trim(), $("password").value); });
  document.querySelectorAll(".demo-btn").forEach((b) => {
    b.addEventListener("click", () => {
      $("email").value = b.dataset.email;
      $("password").value = "";
      $("password").focus();
      $("loginError").textContent = "";
      const hint = document.getElementById("demoHint");
      if (hint) {
        hint.textContent = "Demo password for " + b.textContent.trim() + ": " + b.dataset.pass + " — type it and click Sign in.";
      }
    });
  });
  $("logoutBtn").addEventListener("click", async () => {
    try { await api("/api/logout", { method: "POST" }); } catch {}
    state.user = null;
    showLogin();
  });
  document.querySelectorAll(".tab").forEach((t) => {
    t.addEventListener("click", async () => {
      document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((x) => x.classList.remove("active"));
      t.classList.add("active");
      const tab = t.dataset.tab;
      $("tab-" + tab).classList.add("active");
      if (tab === "dashboard") await loadDashboard();
      if (tab === "students") await loadStudents();
      if (tab === "master") await loadMasterData();
      if (tab === "grades") await loadGrades();
      if (tab === "rbac") await loadRbac();
      if (tab === "audit") await loadAudit();
    });
  });
  let searchTimer;
  $("studentSearch").addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.search = e.target.value; state.page = 1; loadStudents(); }, 200);
  });
  $("prevPage").addEventListener("click", () => { if (state.page > 1) { state.page--; loadStudents(); } });
  $("nextPage").addEventListener("click", () => {
    const pages = Math.max(1, Math.ceil(state.totalStudents / state.limit));
    if (state.page < pages) { state.page++; loadStudents(); }
  });
  $("exportBtn").addEventListener("click", async () => {
    try {
      const res = await fetch("/api/export.csv", { credentials: "same-origin" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Export denied");
      }
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "ums_master_records.csv";
      a.click();
      URL.revokeObjectURL(a.href);
      toast("Exported master records CSV (no credentials included)");
    } catch (e) { toast(e.message); }
  });
  $("addStudentBtn").addEventListener("click", () => {
    $("modalTitle").textContent = "Add Student";
    $("editStudentId").value = "";
    $("fName").value = "";
    $("fEmail").value = "";
    $("fEmail").disabled = false;
    $("fDept").value = "CSE";
    $("fProgram").value = "B.E. CSE";
    $("fYear").value = "1";
    $("fGpa").value = "8.0";
    $("modal").classList.remove("hidden");
  });
  $("modalClose").addEventListener("click", () => $("modal").classList.add("hidden"));
  $("studentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = $("editStudentId").value;
    const payload = {
      full_name: $("fName").value.trim(),
      email: $("fEmail").value.trim(),
      dept_code: $("fDept").value,
      program: $("fProgram").value.trim(),
      year: Number($("fYear").value),
      gpa: Number($("fGpa").value),
    };
    try {
      if (id) await api(`/api/students/${id}`, { method: "PUT", body: JSON.stringify(payload) });
      else await api("/api/students", { method: "POST", body: JSON.stringify(payload) });
      toast(id ? "Student updated" : "Student added");
      $("modal").classList.add("hidden");
      await loadStudents();
      await loadDashboard();
    } catch (err) { toast(err.message); }
  });
  $("saveRbacBtn").addEventListener("click", saveRbac);
}
bindUI();
checkSession();
