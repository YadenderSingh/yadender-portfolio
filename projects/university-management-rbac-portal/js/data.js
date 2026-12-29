/* UMS Registrar's Ledger — Metadata & Schema Bridge
 * Demo buttons NEVER auto-login; manual password entry is required.
 */
(function () {
  "use strict";

  window.UMS_SCHEMA = {
  "deptKey": "dept_code",
  "hasProgram": true,
  "yearKey": "year",
  "gradeScoreKey": "marks",
  "gradeMethod": "POST",
  "gradeCourseKey": "course_code",
  "gradeStudentKey": "student_id",
  "rbacMethod": "POST",
  "rbacUsesChanges": true,
  "gpaScale": 10
};

  window.UMS_DEMO_ACCOUNTS = [
    { role: "Admin", email: "admin@university.edu", hint: "Admin@2025", scope: "Full CRUD, RBAC Matrix, Audit, CSV", tone: "vermilion" },
    { role: "Faculty", email: "faculty@university.edu", hint: "Faculty@2025", scope: "Directory Read, Grade Updates", tone: "amber" },
    { role: "Student", email: "student001@university.edu", hint: "Student@2025", scope: "Own Record & Marks Only", tone: "cobalt" },
    { role: "Guest", email: "guest@university.edu", hint: "Guest@2025", scope: "Catalog & Aggregates Only", tone: "emerald" }
  ];

  window.UMS_META = {
    title: "University Management System",
    subtitle: "Master Data & RBAC Portal — Yadender Singh",
    docRef: "UMS-REG-2026 // SQLITE STDLIB EDITION",
    tickerDefault: "SQLITE · 300 MASTER RECORDS · RBAC ENFORCED · 0 UNAUTHORIZED BREACHES",
    roles: ["Admin", "Faculty", "Student", "Guest"]
  };
})();
