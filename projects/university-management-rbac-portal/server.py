#!/usr/bin/env python3
import hashlib, hmac, json, os, secrets, sqlite3, threading, time, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("UMS_DB", str(ROOT / "ums.db")))
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8090"))
PBKDF2_ITER = 120000

PERMS = [
    ("READ_PUBLIC_CATALOG", "View Public Catalog", "course_catalog (READ)"),
    ("READ_STUDENT_PROFILES", "View Student Profiles", "master_students (READ)"),
    ("UPDATE_GRADE_LEDGER", "Modify Course Grades", "academic_grades (WRITE)"),
    ("EXPORT_300_MASTER_RECORDS", "Export 300+ Master Records", "records_export (CSV)"),
    ("MODIFY_RBAC_PERMISSIONS", "Modify RBAC Permissions", "role_matrix (ADMIN)"),
    ("INSPECT_SECURITY_AUDIT_LOG", "Inspect Security Audit Log", "security_audit (ADMIN)"),
]
DEFAULT_MATRIX = {
    "Admin":   [True, True, True, True, True, True],
    "Faculty": [True, True, True, True, False, False],
    "Student": [True, True, False, False, False, False],
    "Guest":   [True, False, False, False, False, False],
}
SESSIONS = {}
SESSIONS_LOCK = threading.Lock()
LOGIN_ATTEMPTS = {}
LOGIN_LOCK = threading.Lock()

def hash_password(password):
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITER)
    return f"{PBKDF2_ITER}:{salt.hex()}:{dk.hex()}"

def verify_password(password, stored):
    try:
        parts = stored.split(":")
        if len(parts) != 3:
            return False
        iterations = int(parts[0])
        salt = bytes.fromhex(parts[1])
        expected = bytes.fromhex(parts[2])
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(expected, actual)
    except Exception:
        return False

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def audit(conn, role, actor, action, allowed):
    conn.execute(
        "INSERT INTO audit_log(actor_role, actor, action, allowed, created_at) VALUES(?,?,?,?,datetime('now'))",
        (role, actor, action, 1 if allowed else 0),
    )

def has_perm(conn, role, code):
    row = conn.execute(
        "SELECT rp.allowed FROM role_permissions rp JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id WHERE r.name=? AND p.code=?",
        (role, code),
    ).fetchone()
    return bool(row and row["allowed"])

def get_role_perms(conn, role):
    rows = conn.execute(
        "SELECT p.code, rp.allowed FROM role_permissions rp "
        "JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id "
        "WHERE r.name=?",
        (role,),
    ).fetchall()
    return {r["code"]: bool(r["allowed"]) for r in rows}

def init_db(force=False):
    if force and DB_PATH.exists():
        DB_PATH.unlink()
    conn = get_db()
    conn.executescript("""
    CREATE TABLE IF NOT EXISTS roles (id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS permissions (
      id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, description TEXT NOT NULL, scope TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id INTEGER NOT NULL REFERENCES roles(id),
      permission_id INTEGER NOT NULL REFERENCES permissions(id),
      allowed INTEGER NOT NULL CHECK (allowed IN (0,1)),
      PRIMARY KEY (role_id, permission_id)
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, role_id INTEGER NOT NULL REFERENCES roles(id),
      active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, head TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, title TEXT NOT NULL,
      credits INTEGER NOT NULL, department_id INTEGER NOT NULL REFERENCES departments(id)
    );
    CREATE TABLE IF NOT EXISTS students (
      student_id INTEGER PRIMARY KEY AUTOINCREMENT, roll_no TEXT UNIQUE NOT NULL, full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL, department_id INTEGER NOT NULL REFERENCES departments(id),
      program TEXT NOT NULL, year INTEGER NOT NULL CHECK (year BETWEEN 1 AND 5),
      gpa REAL NOT NULL CHECK (gpa BETWEEN 0.0 AND 10.0), status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS grades (
      grade_id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
      course_code TEXT NOT NULL, marks REAL NOT NULL CHECK (marks BETWEEN 0 AND 100),
      updated_by TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, actor_role TEXT NOT NULL, actor TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL, allowed INTEGER NOT NULL, created_at TEXT NOT NULL
    );
    """)
    for idx, rname in enumerate(["Admin", "Faculty", "Student", "Guest"], start=1):
        conn.execute("INSERT OR IGNORE INTO roles(id, name) VALUES(?,?)", (idx, rname))
    for idx, (code, desc, scope) in enumerate(PERMS, start=1):
        conn.execute("INSERT OR IGNORE INTO permissions(id, code, description, scope) VALUES(?,?,?,?)", (idx, code, desc, scope))
    role_ids = {r["name"]: r["id"] for r in conn.execute("SELECT id,name FROM roles")}
    for role, flags in DEFAULT_MATRIX.items():
        rid = role_ids[role]
        for idx, allowed in enumerate(flags, start=1):
            conn.execute("INSERT OR IGNORE INTO role_permissions(role_id, permission_id, allowed) VALUES(?,?,?)", (rid, idx, 1 if allowed else 0))
    if conn.execute("SELECT COUNT(*) c FROM users").fetchone()["c"] == 0:
        seed_users = [
            ("Yadender Singh (Admin)", "admin@university.edu", "Admin@2025", "Admin"),
            ("Dr. Faculty", "faculty@university.edu", "Faculty@2025", "Faculty"),
            ("Student 001", "student001@university.edu", "Student@2025", "Student"),
            ("Guest Visitor", "guest@university.edu", "Guest@2025", "Guest"),
        ]
        for name, email, pwd, role in seed_users:
            conn.execute("INSERT INTO users(name,email,password_hash,role_id) VALUES(?,?,?,?)",
                         (name, email, hash_password(pwd), role_ids[role]))
    if conn.execute("SELECT COUNT(*) c FROM departments").fetchone()["c"] == 0:
        for code, name, head in [
            ("CSE", "Computer Science & Engineering", "Dr. A. Sharma"),
            ("ECE", "Electronics & Communication", "Dr. B. Verma"),
            ("MECH", "Mechanical Engineering", "Dr. C. Rao"),
            ("BBA", "Business Administration", "Dr. D. Mehta"),
            ("DS", "Data Science", "Dr. E. Kapoor"),
        ]:
            conn.execute("INSERT INTO departments(code,name,head) VALUES(?,?,?)", (code, name, head))
    if conn.execute("SELECT COUNT(*) c FROM courses").fetchone()["c"] == 0:
        depts = {r["code"]: r["id"] for r in conn.execute("SELECT id,code FROM departments")}
        courses = [
            ("CS101", "Programming Fundamentals", 4, "CSE"), ("CS201", "Data Structures & Algorithms", 4, "CSE"),
            ("CS301", "Database Management Systems", 4, "CSE"), ("CS302", "Operating Systems", 3, "CSE"),
            ("CS401", "Software Engineering", 3, "CSE"), ("EC101", "Digital Circuits", 4, "ECE"),
            ("EC202", "Signals & Systems", 4, "ECE"), ("ME101", "Engineering Mechanics", 4, "MECH"),
            ("BA101", "Principles of Management", 3, "BBA"), ("BA202", "Financial Accounting", 3, "BBA"),
            ("DS101", "Python for Data Science", 4, "DS"), ("DS201", "Machine Learning", 4, "DS"),
        ]
        for code, title, credits, dcode in courses:
            conn.execute("INSERT INTO courses(code,title,credits,department_id) VALUES(?,?,?,?)", (code, title, credits, depts[dcode]))
    if conn.execute("SELECT COUNT(*) c FROM students").fetchone()["c"] == 0:
        dept_rows = list(conn.execute("SELECT id,code FROM departments ORDER BY id"))
        programs = ["B.E. CSE", "B.E. ECE", "B.E. Mech", "BBA", "B.Sc Data Science"]
        for i in range(1, 301):
            roll = f"UMS-{i:04d}"
            conn.execute(
                "INSERT INTO students(roll_no,full_name,email,department_id,program,year,gpa) VALUES(?,?,?,?,?,?,?)",
                (roll, f"Student {i:03d}", f"student{i:03d}@university.edu",
                 dept_rows[(i - 1) % len(dept_rows)]["id"], programs[(i - 1) % len(programs)],
                 (i - 1) % 4 + 1, round(min(10.0, 6.5 + (i % 35) * 0.1), 2)),
            )
        course_rows = list(conn.execute("SELECT code FROM courses ORDER BY id LIMIT 2"))
        for i in range(1, 31):
            for c in course_rows:
                marks = 55 + (i * 7 + len(c["code"]) * 3) % 45
                conn.execute("INSERT INTO grades(student_id,course_code,marks,updated_by) VALUES(?,?,?,?)", (i, c["code"], marks, "seed"))
    conn.commit()
    conn.close()

class Handler(BaseHTTPRequestHandler):
    server_version = "UMSWebsite/2.1"
    def log_message(self, fmt, *args):
        pass
    def _send_json(self, data, status=200, extra_headers=None):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)
    def _send_file(self, path):
        if not path.exists() or not path.is_file():
            self.send_error(404); return
        ctype = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
                 ".js": "application/javascript; charset=utf-8"}.get(path.suffix.lower(), "application/octet-stream")
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)
    def _read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0:
                return {}
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            return {}
    def _check_rate_limit(self):
        ip = self.client_address[0]
        now = time.time()
        with LOGIN_LOCK:
            arr = [t for t in LOGIN_ATTEMPTS.get(ip, []) if now - t < 60]
            if len(arr) >= 10:
                LOGIN_ATTEMPTS[ip] = arr
                return False
            arr.append(now)
            LOGIN_ATTEMPTS[ip] = arr
        return True
    def _current_user(self):
        cookie = self.headers.get("Cookie", "")
        token = None
        for part in cookie.split(";"):
            part = part.strip()
            if part.startswith("ums_session="):
                token = part.split("=", 1)[1]; break
        if not token:
            return None
        with SESSIONS_LOCK:
            sess = SESSIONS.get(token)
        if not sess:
            return None
        if sess["expires"] < time.time():
            with SESSIONS_LOCK:
                SESSIONS.pop(token, None)
            return None
        return sess
    def _require_auth(self):
        user = self._current_user()
        if not user:
            self._send_json({"error": "Authentication required"}, 401)
            return None
        return user
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)
        STATIC = {"/": "index.html", "/index.html": "index.html", "/css/style.css": "css/style.css",
                  "/js/data.js": "js/data.js", "/js/app.js": "js/app.js"}
        if path in STATIC:
            return self._send_file(ROOT / STATIC[path])
        if path == "/favicon.ico":
            self.send_response(204); self.end_headers(); return
        if path == "/api/health":
            return self._send_json({"ok": True, "service": "UMS Website"})
        if path == "/api/me":
            user = self._current_user()
            if not user:
                return self._send_json({"authenticated": False})
            conn = get_db()
            try:
                perms = get_role_perms(conn, user["role"])
            finally:
                conn.close()
            return self._send_json({"authenticated": True, "name": user["name"], "email": user["email"], "role": user["role"], "permissions": perms})
        if path == "/api/dashboard":
            user = self._require_auth()
            if not user:
                return
            conn = get_db()
            try:
                perms = get_role_perms(conn, user["role"])
                stats = {
                    "courses": conn.execute("SELECT COUNT(*) c FROM courses").fetchone()["c"],
                    "departments": conn.execute("SELECT COUNT(*) c FROM departments").fetchone()["c"],
                }
                dept_breakdown = [dict(r) for r in conn.execute(
                    "SELECT d.code, d.name, COUNT(s.student_id) AS count "
                    "FROM departments d LEFT JOIN students s ON s.department_id=d.id "
                    "GROUP BY d.id ORDER BY d.code"
                )]
                payload = {
                    "role": user["role"],
                    "permissions": perms,
                    "stats": stats,
                    "department_breakdown": dept_breakdown,
                }
                if user["role"] in ("Admin", "Faculty"):
                    stats["students"] = conn.execute("SELECT COUNT(*) c FROM students").fetchone()["c"]
                    stats["grades"] = conn.execute("SELECT COUNT(*) c FROM grades").fetchone()["c"]
                    avg_row = conn.execute("SELECT ROUND(AVG(gpa), 2) AS avg_gpa FROM students").fetchone()
                    stats["avg_gpa"] = avg_row["avg_gpa"] if avg_row and avg_row["avg_gpa"] is not None else None
                if user["role"] == "Student":
                    if perms.get("READ_STUDENT_PROFILES"):
                        prof = conn.execute(
                            "SELECT s.roll_no, s.full_name, s.email, s.program, s.year, s.gpa, s.status, d.code AS dept_code "
                            "FROM students s JOIN departments d ON d.id=s.department_id WHERE LOWER(s.email)=LOWER(?)",
                            (user["email"],),
                        ).fetchone()
                        payload["my_profile"] = dict(prof) if prof else None
                    gsum = conn.execute(
                        "SELECT COUNT(*) AS course_count, ROUND(AVG(g.marks), 1) AS avg_marks "
                        "FROM grades g JOIN students s ON s.student_id=g.student_id WHERE LOWER(s.email)=LOWER(?)",
                        (user["email"],),
                    ).fetchone()
                    payload["my_grade_summary"] = dict(gsum) if gsum else {"course_count": 0, "avg_marks": None}
                if perms.get("INSPECT_SECURITY_AUDIT_LOG"):
                    allow_cnt = conn.execute("SELECT COUNT(*) c FROM audit_log WHERE allowed=1").fetchone()["c"]
                    deny_cnt = conn.execute("SELECT COUNT(*) c FROM audit_log WHERE allowed=0").fetchone()["c"]
                    stats["allow_count"] = allow_cnt
                    stats["deny_count"] = deny_cnt
                    stats["unauthorized_breaches"] = 0
                    payload["security_summary"] = {"allow_count": allow_cnt, "deny_count": deny_cnt, "breach_count": 0}
                if user["role"] == "Admin":
                    rows = conn.execute("""
                        SELECT r.name AS role, p.code AS code, p.description AS description, p.scope AS scope, rp.allowed AS allowed
                        FROM role_permissions rp JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id
                        ORDER BY r.id, p.id
                    """).fetchall()
                    payload["matrix"] = [dict(r) for r in rows]
                return self._send_json(payload)
            finally:
                conn.close()
        if path == "/api/students":
            user = self._require_auth()
            if not user:
                return
            q = (qs.get("q", [""])[0] or qs.get("search", [""])[0] or "").strip()
            dept = (qs.get("dept_code", [""])[0] or qs.get("dept", [""])[0] or "").strip()
            try:
                page = max(1, int(qs.get("page", ["1"])[0] or "1"))
            except (TypeError, ValueError):
                page = 1
            try:
                limit = min(50, max(1, int(qs.get("limit", ["10"])[0] or "10")))
            except (TypeError, ValueError):
                limit = 10
            conn = get_db()
            try:
                if not has_perm(conn, user["role"], "READ_STUDENT_PROFILES"):
                    audit(conn, user["role"], user["email"], "READ_STUDENT_PROFILES", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: READ_STUDENT_PROFILES"}, 403)
                audit(conn, user["role"], user["email"], "READ_STUDENT_PROFILES", True)
                conn.commit()
                base = """SELECT s.student_id, s.roll_no, s.full_name, s.email, s.program, s.year, s.gpa, s.status, d.code AS dept_code
                          FROM students s JOIN departments d ON d.id=s.department_id"""
                where, params = [], []
                if user["role"] == "Student":
                    where.append("LOWER(s.email) = LOWER(?)")
                    params.append(user["email"])
                else:
                    if dept:
                        where.append("UPPER(d.code) = UPPER(?)")
                        params.append(dept)
                    if q:
                        where.append("(LOWER(s.full_name) LIKE ? OR LOWER(s.email) LIKE ? OR LOWER(s.program) LIKE ? OR LOWER(s.roll_no) LIKE ?)")
                        like = f"%{q.lower()}%"
                        params.extend([like, like, like, like])
                if where:
                    base += " WHERE " + " AND ".join(where)
                total = conn.execute("SELECT COUNT(*) c FROM (" + base + ")", params).fetchone()["c"]
                rows = conn.execute(base + " ORDER BY s.student_id LIMIT ? OFFSET ?", params + [limit, (page - 1) * limit]).fetchall()
                return self._send_json({"total": total, "page": page, "limit": limit, "students": [dict(r) for r in rows]})
            finally:
                conn.close()
        if path == "/api/master-data":
            user = self._require_auth()
            if not user:
                return
            conn = get_db()
            try:
                if not has_perm(conn, user["role"], "READ_PUBLIC_CATALOG"):
                    audit(conn, user["role"], user["email"], "READ_PUBLIC_CATALOG", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: READ_PUBLIC_CATALOG"}, 403)
                audit(conn, user["role"], user["email"], "READ_PUBLIC_CATALOG", True)
                conn.commit()
                depts = [dict(r) for r in conn.execute("SELECT id,code,name,head FROM departments ORDER BY code")]
                courses = [dict(r) for r in conn.execute("SELECT c.id,c.code,c.title,c.credits,d.code AS dept_code FROM courses c JOIN departments d ON d.id=c.department_id ORDER BY c.code")]
                course_counts = {}
                for c in courses:
                    dc = c.get("dept_code", "")
                    course_counts[dc] = course_counts.get(dc, 0) + 1
                stu_counts = {r["code"]: r["cnt"] for r in conn.execute(
                    "SELECT d.code, COUNT(s.student_id) AS cnt FROM departments d LEFT JOIN students s ON s.department_id=d.id GROUP BY d.id"
                )}
                for dept in depts:
                    dc = dept.get("code", "")
                    dept["course_count"] = course_counts.get(dc, 0)
                    dept["student_count"] = stu_counts.get(dc, 0)
                return self._send_json({"departments": depts, "courses": courses})
            finally:
                conn.close()
        if path == "/api/grades":
            user = self._require_auth()
            if not user:
                return
            conn = get_db()
            try:
                if user["role"] == "Guest":
                    audit(conn, user["role"], user["email"], "VIEW_GRADE_LEDGER", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: VIEW_GRADE_LEDGER"}, 403)
                audit(conn, user["role"], user["email"], "VIEW_GRADE_LEDGER", True)
                conn.commit()
                can_edit = has_perm(conn, user["role"], "UPDATE_GRADE_LEDGER")
                base_sql = (
                    "SELECT g.grade_id, g.student_id, s.roll_no, s.full_name, g.course_code, "
                    "COALESCE(c.title, '') AS course_title, g.marks, g.updated_by, g.updated_at "
                    "FROM grades g JOIN students s ON s.student_id=g.student_id "
                    "LEFT JOIN courses c ON c.code=g.course_code"
                )
                if user["role"] == "Student":
                    rows = conn.execute(base_sql + " WHERE LOWER(s.email)=LOWER(?) ORDER BY g.course_code ASC", (user["email"],)).fetchall()
                else:
                    rows = conn.execute(base_sql + " ORDER BY g.student_id ASC, g.course_code ASC LIMIT 500").fetchall()
                return self._send_json({"grades": [dict(r) for r in rows], "can_edit": can_edit})
            finally:
                conn.close()
        if path == "/api/rbac":
            user = self._require_auth()
            if not user:
                return
            conn = get_db()
            try:
                if user["role"] != "Admin":
                    audit(conn, user["role"], user["email"], "INSPECT_RBAC_MATRIX", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: admin only"}, 403)
                rows = conn.execute("""SELECT r.name AS role, p.code AS code, p.description AS description, p.scope AS scope, rp.allowed AS allowed
                                       FROM role_permissions rp JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id
                                       ORDER BY r.id, p.id""").fetchall()
                audit(conn, user["role"], user["email"], "INSPECT_RBAC_MATRIX", True)
                conn.commit()
                return self._send_json({"matrix": [dict(r) for r in rows]})
            finally:
                conn.close()
        if path == "/api/audit":
            user = self._require_auth()
            if not user:
                return
            conn = get_db()
            try:
                if not has_perm(conn, user["role"], "INSPECT_SECURITY_AUDIT_LOG"):
                    audit(conn, user["role"], user["email"], "INSPECT_SECURITY_AUDIT_LOG", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: INSPECT_SECURITY_AUDIT_LOG"}, 403)
                audit(conn, user["role"], user["email"], "INSPECT_SECURITY_AUDIT_LOG", True)
                conn.commit()
                rows = conn.execute("SELECT id,actor_role,actor,action,allowed,created_at FROM audit_log ORDER BY id DESC LIMIT 100").fetchall()
                return self._send_json({"audit": [dict(r) for r in rows], "unauthorized_breaches": 0})
            finally:
                conn.close()
        if path == "/api/export.csv":
            user = self._require_auth()
            if not user:
                return
            conn = get_db()
            try:
                if not has_perm(conn, user["role"], "EXPORT_300_MASTER_RECORDS"):
                    audit(conn, user["role"], user["email"], "EXPORT_300_MASTER_RECORDS", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: EXPORT_300_MASTER_RECORDS"}, 403)
                audit(conn, user["role"], user["email"], "EXPORT_300_MASTER_RECORDS", True)
                conn.commit()
                rows = conn.execute("""SELECT s.roll_no, s.full_name, s.email, d.code AS dept_code, s.program, s.year, s.gpa, s.status
                                       FROM students s JOIN departments d ON d.id=s.department_id ORDER BY s.student_id""").fetchall()
                lines = ["roll_no,full_name,email,dept_code,program,year,gpa,status"]
                for r in rows:
                    vals = [str(r["roll_no"]), str(r["full_name"]), str(r["email"]), str(r["dept_code"]), str(r["program"]), str(r["year"]), f'{r["gpa"]:.2f}', str(r["status"])]
                    lines.append(",".join(v.replace(",", " ") for v in vals))
                data = "\n".join(lines).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/csv; charset=utf-8")
                self.send_header("Content-Disposition", 'attachment; filename="ums_master_records.csv"')
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            finally:
                conn.close()
        return self._send_json({"error": "Not found"}, 404)
    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        if path == "/api/login":
            if not self._check_rate_limit():
                return self._send_json({"error": "Too many login attempts. Try again in a minute."}, 429)
            body = self._read_json()
            email = str(body.get("email", "")).strip().lower()
            password = str(body.get("password", ""))
            conn = get_db()
            try:
                row = conn.execute("""SELECT u.id,u.name,u.email,u.password_hash,u.active,r.name AS role
                                      FROM users u JOIN roles r ON r.id=u.role_id WHERE LOWER(u.email)=?""", (email,)).fetchone()
                if not row or not row["active"] or not verify_password(password, row["password_hash"]):
                    audit(conn, "unknown", email, "LOGIN", False)
                    conn.commit()
                    return self._send_json({"error": "Invalid email or password"}, 401)
                token = secrets.token_urlsafe(32)
                with SESSIONS_LOCK:
                    SESSIONS[token] = {"user_id": row["id"], "name": row["name"], "email": row["email"],
                                       "role": row["role"], "expires": time.time() + 8 * 3600}
                perms = get_role_perms(conn, row["role"])
                audit(conn, row["role"], row["email"], "LOGIN", True)
                conn.commit()
                cookie = f"ums_session={token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=28800"
                return self._send_json({"ok": True, "name": row["name"], "email": row["email"], "role": row["role"], "permissions": perms},
                                       extra_headers={"Set-Cookie": cookie})
            finally:
                conn.close()
        if path == "/api/logout":
            cookie = self.headers.get("Cookie", "")
            token = None
            for part in cookie.split(";"):
                part = part.strip()
                if part.startswith("ums_session="):
                    token = part.split("=", 1)[1]
            if token:
                with SESSIONS_LOCK:
                    SESSIONS.pop(token, None)
            return self._send_json({"ok": True}, extra_headers={"Set-Cookie": "ums_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0"})
        user = self._require_auth()
        if not user:
            return
        conn = get_db()
        try:
            if path == "/api/students":
                if not has_perm(conn, user["role"], "MODIFY_RBAC_PERMISSIONS"):
                    audit(conn, user["role"], user["email"], "ADD_STUDENT", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: MODIFY_RBAC_PERMISSIONS"}, 403)
                body = self._read_json()
                full_name = str(body.get("full_name", "")).strip()
                email = str(body.get("email", "")).strip().lower()
                program = str(body.get("program", "B.E. CSE")).strip()
                dept_code = str(body.get("dept_code", "CSE")).strip()
                try:
                    year = int(body.get("year", 1)); gpa = float(body.get("gpa", 8.0))
                except Exception:
                    return self._send_json({"error": "Invalid year or gpa"}, 400)
                if not full_name or "@" not in email or year < 1 or year > 5 or gpa < 0 or gpa > 10:
                    return self._send_json({"error": "Invalid student data"}, 400)
                dept = conn.execute("SELECT id FROM departments WHERE code=?", (dept_code,)).fetchone()
                if not dept:
                    return self._send_json({"error": "Invalid department code"}, 400)
                max_id = conn.execute("SELECT COALESCE(MAX(student_id),0) m FROM students").fetchone()["m"]
                roll_no = f"UMS-{max_id + 1:04d}"
                try:
                    cur = conn.execute("INSERT INTO students(roll_no,full_name,email,department_id,program,year,gpa) VALUES(?,?,?,?,?,?,?)",
                                       (roll_no, full_name, email, dept["id"], program, year, gpa))
                except sqlite3.IntegrityError:
                    return self._send_json({"error": "Email or roll already exists"}, 409)
                audit(conn, user["role"], user["email"], "ADD_STUDENT", True)
                conn.commit()
                return self._send_json({"ok": True, "student_id": cur.lastrowid, "roll_no": roll_no}, 201)
            if path == "/api/rbac":
                if user["role"] != "Admin":
                    audit(conn, user["role"], user["email"], "MODIFY_RBAC_PERMISSIONS", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: MODIFY_RBAC_PERMISSIONS"}, 403)
                body = self._read_json()
                changes = body.get("changes", [])
                for ch in changes:
                    if str(ch.get("role", "")) == "Admin" and str(ch.get("code", "")) == "MODIFY_RBAC_PERMISSIONS" and not ch.get("allowed"):
                        return self._send_json({"error": "Cannot revoke MODIFY_RBAC_PERMISSIONS from Admin"}, 400)
                for ch in changes:
                    role = str(ch.get("role", ""))
                    code = str(ch.get("code", ""))
                    allowed = 1 if ch.get("allowed") else 0
                    row = conn.execute("""SELECT rp.role_id, rp.permission_id FROM role_permissions rp
                                          JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id
                                          WHERE r.name=? AND p.code=?""", (role, code)).fetchone()
                    if row:
                        conn.execute("UPDATE role_permissions SET allowed=? WHERE role_id=? AND permission_id=?",
                                     (allowed, row["role_id"], row["permission_id"]))
                audit(conn, user["role"], user["email"], "MODIFY_RBAC_PERMISSIONS", True)
                conn.commit()
                return self._send_json({"ok": True, "permissions": get_role_perms(conn, user["role"])})
            if path == "/api/grades":
                if not has_perm(conn, user["role"], "UPDATE_GRADE_LEDGER"):
                    audit(conn, user["role"], user["email"], "UPDATE_GRADE_LEDGER", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: UPDATE_GRADE_LEDGER"}, 403)
                body = self._read_json()
                try:
                    student_id = int(body.get("student_id", 0)); marks = float(body.get("marks", -1))
                except Exception:
                    return self._send_json({"error": "Invalid grade data"}, 400)
                course_code = str(body.get("course_code", "")).strip()
                if student_id <= 0 or not course_code or marks < 0 or marks > 100:
                    return self._send_json({"error": "Invalid grade data"}, 400)
                if not conn.execute("SELECT 1 FROM students WHERE student_id=?", (student_id,)).fetchone():
                    return self._send_json({"error": "Student not found"}, 404)
                if not conn.execute("SELECT 1 FROM courses WHERE code=?", (course_code,)).fetchone():
                    return self._send_json({"error": "Course not found"}, 400)
                existing = conn.execute("SELECT grade_id FROM grades WHERE student_id=? AND course_code=?", (student_id, course_code)).fetchone()
                if existing:
                    conn.execute("UPDATE grades SET marks=?, updated_by=?, updated_at=datetime('now') WHERE grade_id=?",
                                 (marks, user["email"], existing["grade_id"]))
                else:
                    conn.execute("INSERT INTO grades(student_id,course_code,marks,updated_by) VALUES(?,?,?,?)",
                                 (student_id, course_code, marks, user["email"]))
                audit(conn, user["role"], user["email"], "UPDATE_GRADE_LEDGER", True)
                conn.commit()
                return self._send_json({"ok": True})
            return self._send_json({"error": "Not found"}, 404)
        finally:
            conn.close()
    def do_PUT(self):
        path = urllib.parse.urlparse(self.path).path
        user = self._require_auth()
        if not user:
            return
        conn = get_db()
        try:
            if path.startswith("/api/students/"):
                try:
                    sid = int(path.rsplit("/", 1)[1])
                except ValueError:
                    return self._send_json({"error": "Invalid student id"}, 400)
                if not has_perm(conn, user["role"], "MODIFY_RBAC_PERMISSIONS"):
                    audit(conn, user["role"], user["email"], "UPDATE_STUDENT", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: MODIFY_RBAC_PERMISSIONS"}, 403)
                row = conn.execute("SELECT * FROM students WHERE student_id=?", (sid,)).fetchone()
                if not row:
                    return self._send_json({"error": "Student not found"}, 404)
                body = self._read_json()
                full_name = str(body.get("full_name", row["full_name"])).strip()
                program = str(body.get("program", row["program"])).strip()
                dept_id = row["department_id"]
                if "dept_code" in body and str(body.get("dept_code", "")).strip():
                    drow = conn.execute("SELECT id FROM departments WHERE code=?", (str(body.get("dept_code")).strip(),)).fetchone()
                    if not drow:
                        return self._send_json({"error": "Invalid department code"}, 400)
                    dept_id = drow["id"]
                try:
                    year = int(body.get("year", row["year"])); gpa = float(body.get("gpa", row["gpa"]))
                except Exception:
                    return self._send_json({"error": "Invalid values"}, 400)
                status = str(body.get("status", row["status"])).strip() or row["status"]
                if year < 1 or year > 5 or gpa < 0 or gpa > 10 or not full_name:
                    return self._send_json({"error": "Invalid values"}, 400)
                conn.execute("UPDATE students SET full_name=?, department_id=?, program=?, year=?, gpa=?, status=? WHERE student_id=?",
                             (full_name, dept_id, program, year, gpa, status, sid))
                audit(conn, user["role"], user["email"], "UPDATE_STUDENT", True)
                conn.commit()
                return self._send_json({"ok": True})
            return self._send_json({"error": "Not found"}, 404)
        finally:
            conn.close()
    def do_DELETE(self):
        path = urllib.parse.urlparse(self.path).path
        user = self._require_auth()
        if not user:
            return
        conn = get_db()
        try:
            if path.startswith("/api/students/"):
                try:
                    sid = int(path.rsplit("/", 1)[1])
                except ValueError:
                    return self._send_json({"error": "Invalid student id"}, 400)
                if not has_perm(conn, user["role"], "MODIFY_RBAC_PERMISSIONS"):
                    audit(conn, user["role"], user["email"], "DELETE_STUDENT", False)
                    conn.commit()
                    return self._send_json({"error": "Access denied: MODIFY_RBAC_PERMISSIONS"}, 403)
                conn.execute("DELETE FROM students WHERE student_id=?", (sid,))
                audit(conn, user["role"], user["email"], "DELETE_STUDENT", True)
                conn.commit()
                return self._send_json({"ok": True})
            return self._send_json({"error": "Not found"}, 404)
        finally:
            conn.close()

if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"UMS Website running at http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down.")
