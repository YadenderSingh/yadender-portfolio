# University Management System & Master Data Portal (Website)
Yadender Singh — Java · Python · SQL · Linux · RBAC Web App

## Features
- Secure login (PBKDF2) with roles: Admin, Faculty, Student, Guest
- Python stdlib backend (`server.py`) + SQLite (`ums.db`)
- 300+ seeded Master Data students, 5 Departments, 12 Courses, Grade Ledger
- Server-side RBAC (6 permissions) enforced on every API endpoint
- Security Audit Log of ALLOW/DENY decisions
- CSV export (RBAC gated, never exports passwords/hashes)
- Master Data CRUD + Grade updates + RBAC matrix editing (Admin)
- Lightweight, zero pip installs, embeddable in yadender-xp / portfolio

## Run
cd ~/yadender-projects/university-management-rbac-portal
python3 server.py
# open http://localhost:8090

## Demo logins
Admin: admin@university.edu / Admin@2025
Faculty: faculty@university.edu / Faculty@2025
Student: student001@university.edu / Student@2025
Guest: guest@university.edu / Guest@2025

## Tests
python3 test_ums.py
