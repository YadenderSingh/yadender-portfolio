#!/usr/bin/env python3
import json, os, socket, subprocess, sys, tempfile, time, urllib.request, urllib.error
from http.cookiejar import CookieJar
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p

def req(op, base, method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    hdr = {"Content-Type": "application/json"} if data is not None else {}
    r = urllib.request.Request(base + path, data=data, headers=hdr, method=method)
    try:
        with op.open(r, timeout=5) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()

def j(raw):
    try: return json.loads(raw.decode())
    except Exception: return {}

def ok(cond, msg):
    if not cond: raise AssertionError("FAIL: " + msg)

def main():
    port = free_port()
    base = f"http://127.0.0.1:{port}"
    fd, db = tempfile.mkstemp(prefix="ums_test_", suffix=".db"); os.close(fd); os.unlink(db)
    env = os.environ.copy(); env["PORT"] = str(port); env["UMS_DB"] = db
    proc = subprocess.Popen([sys.executable, str(ROOT / "server.py")], cwd=str(ROOT), env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        for _ in range(40):
            try:
                with urllib.request.urlopen(base + "/api/health", timeout=1) as r:
                    if r.status == 200: break
            except Exception: time.sleep(0.15)
        else:
            raise RuntimeError("Server did not start")
        anon = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        st, _ = req(anon, base, "GET", "/api/students"); ok(st == 401, "unauth students 401")
        st, _ = req(anon, base, "POST", "/api/login", {"email":"admin@university.edu","password":"bad"}); ok(st == 401, "bad login 401")

        creds = {
            "Admin": ("admin@university.edu","Admin@2025"),
            "Faculty": ("faculty@university.edu","Faculty@2025"),
            "Student": ("student001@university.edu","Student@2025"),
            "Guest": ("guest@university.edu","Guest@2025"),
        }
        ops = {}
        for role, (em, pw) in creds.items():
            op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
            st, raw = req(op, base, "POST", "/api/login", {"email":em,"password":pw})
            ok(st == 200 and j(raw).get("role") == role, f"login {role}")
            ops[role] = op

        admin, faculty, student, guest = ops["Admin"], ops["Faculty"], ops["Student"], ops["Guest"]
        st, raw = req(admin, base, "GET", "/api/dashboard")
        d = j(raw); ok(st == 200 and d["stats"]["students"] >= 300 and d["stats"]["departments"] == 5, "dashboard stats")

        st, raw = req(admin, base, "GET", "/api/students?page=1&limit=10")
        ok(st == 200 and j(raw)["total"] >= 300, "admin students 300")
        st, _ = req(guest, base, "GET", "/api/students"); ok(st == 403, "guest students 403")
        st, raw = req(student, base, "GET", "/api/students?page=1&limit=10")
        d = j(raw); ok(st == 200 and d["total"] == 1 and d["students"][0]["email"] == "student001@university.edu", "student own record")

        st, raw = req(admin, base, "GET", "/api/master-data")
        d = j(raw); ok(st == 200 and len(d["departments"]) == 5 and len(d["courses"]) == 12, "master data")
        st, _ = req(faculty, base, "POST", "/api/students", {"full_name":"X","email":"x@u.edu","dept_code":"CSE","program":"B.E. CSE","year":1,"gpa":7})
        ok(st == 403, "faculty add 403")
        st, raw = req(admin, base, "POST", "/api/students", {"full_name":"Test Student","email":"test.student@university.edu","dept_code":"CSE","program":"B.E. CSE","year":2,"gpa":8.5})
        ok(st == 201, "admin add 201")
        sid = j(raw).get("student_id")
        st, _ = req(admin, base, "PUT", f"/api/students/{sid}", {"full_name":"Test Updated","program":"B.E. CSE","year":3,"gpa":9.0})
        ok(st == 200, "admin edit 200")
        st, _ = req(faculty, base, "DELETE", f"/api/students/{sid}"); ok(st == 403, "faculty delete 403")
        st, _ = req(admin, base, "DELETE", f"/api/students/{sid}"); ok(st == 200, "admin delete 200")

        st, raw = req(admin, base, "GET", "/api/audit")
        rows = j(raw)["audit"]; ok(st == 200 and any(r["allowed"] == 0 for r in rows) and any(r["allowed"] == 1 for r in rows), "audit allow+deny")
        st, _ = req(faculty, base, "GET", "/api/audit"); ok(st == 403, "faculty audit 403")

        st, raw = req(admin, base, "GET", "/api/export.csv")
        txt = raw.decode(errors="ignore")
        ok(st == 200 and "roll_no,full_name,email" in txt and "password" not in txt.lower(), "export csv safe")
        st, _ = req(guest, base, "GET", "/api/export.csv"); ok(st == 403, "guest export 403")
        st, _ = req(faculty, base, "POST", "/api/grades", {"student_id":1,"course_code":"CS101","marks":91}); ok(st == 200, "faculty grade 200")
        st, _ = req(student, base, "POST", "/api/grades", {"student_id":1,"course_code":"CS101","marks":99}); ok(st == 403, "student grade 403")

        st, _ = req(admin, base, "POST", "/api/rbac", {"changes":[{"role":"Guest","code":"READ_PUBLIC_CATALOG","allowed":False}]})
        ok(st == 200, "rbac toggle off")
        st, _ = req(guest, base, "GET", "/api/master-data"); ok(st == 403, "guest denied after toggle")
        st, _ = req(admin, base, "POST", "/api/rbac", {"changes":[{"role":"Guest","code":"READ_PUBLIC_CATALOG","allowed":True}]})
        st, _ = req(guest, base, "GET", "/api/master-data"); ok(st == 200, "guest allowed after revert")

        print("ALL UMS WEBSITE TESTS PASSED")
    finally:
        proc.terminate()
        try: proc.wait(timeout=3)
        except Exception: proc.kill()
        if os.path.exists(db):
            try: os.unlink(db)
            except Exception: pass

if __name__ == "__main__":
    main()
