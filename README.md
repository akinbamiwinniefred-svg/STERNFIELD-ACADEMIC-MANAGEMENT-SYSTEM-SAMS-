# Sternfield Academic Management System (SAMS)

A multi-role school management platform for Sternfield College, built with HTML5, CSS3, vanilla JavaScript and a Python Flask backend.

## Roles and core workflows

- **Administrator:** student/staff directories, account approvals, attendance reporting, calendar management, examination and test result review/publication.
- **Class Teacher:** class attendance, examination ResultCraft, test ResultCraft, calendar and profile.
- **Subject Teacher:** subject attendance register, calendar and profile. Subject Teachers do not generate results.
- **Student:** published results, calendar, timetable, study goals and profile.

The separate examination and test-result workflows, the class/subject attendance distinction, and role permissions are preserved.

## Run locally

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python run.py
```

Open `http://localhost:5000`. Do not open the HTML files directly; Flask serves the frontend and API together.

Local development uses SQLite when `DATABASE_URL` is not set. The production configuration requires PostgreSQL.

## PostgreSQL

Set `DATABASE_URL` and `SAMS_SECRET_KEY` as private environment variables. To migrate the supplied SQLite database, follow `backend/README.md` and run:

```bash
cd backend
python scripts/migrate_sqlite_to_postgres.py
```

The migration script backs up the SQLite source, refuses a non-empty PostgreSQL destination, transfers records and verifies row counts and relationships. It never deletes the SQLite source. A live migration is not considered complete until it has run successfully against the actual hosted PostgreSQL database.

## Frontend/API configuration

When Flask serves the site, it provides the API base URL dynamically at the same origin. For a separately hosted static preview, `js/sams-api-config.js` can be configured manually.

`LOCAL_PREVIEW` is disabled by default. It must be explicitly set to `true` to enable single-browser localStorage demo behaviour. A failed real API request will not silently fall back to local data.

## Project structure

- `index.html`, `about.html`, `how-it-works.html`, `portal.html` — public pages
- `admin/` — administrator portal
- `teacher/` — Class Teacher and Subject Teacher portals
- `college/class-teacher/resultcraft/` — examination ResultCraft
- `college/class-teacher/test-resultcraft/` — test ResultCraft
- `student/` — student portal
- `css/`, `js/`, `assets/` — shared frontend assets
- `backend/sams_backend/` — Flask application, routes, security and database layer
- `backend/scripts/` — database migration utilities
- `backend/tests/` — API regression tests

## Deployment

Recommended: deploy the full Flask application as one Railway web service and attach a managed PostgreSQL database. See `backend/README.md` and `railway.json`.

## Data handling

The SQLite database supplied with this project is retained as the migration source. Back it up before any migration or production database change. Never use localStorage as the shared school database or enter live confidential student records into preview mode.


## School sections and school-wide messages

The public portal now starts with `school-sections.html`, which offers Preschool, Lower Primary, Upper Primary and College. The selected section is stored in the browser as `sams.activeSection` and is used by both Exam and Test result generators to load the correct class list and default learning areas. College keeps its existing subject set; Chemistry and Physics are not included in Preschool or Primary defaults. Primary and Preschool student dashboards omit College-only reading timetable and study-goal tools.

Administrators can use `admin/school-messages.html` to send a school-wide in-app announcement. The backend creates an inbox entry for every active SAMS user account. Guardian contacts saved from the teacher Parent Contacts page are stored centrally and included in each broadcast's guardian contact snapshot; existing student parent-phone records are included too. Student and teacher dashboards show announcements, and parents can read them from the student's portal. Direct SMS/WhatsApp delivery is not enabled until an external messaging provider is configured.


## Local browser preview (before backend deployment)
1. Run the project through `http://localhost` (do not open HTML files directly).
2. Open the SAMS homepage and choose Preschool, Lower Primary, Upper Primary or College.
3. Use each role's Sign up page to create a temporary demo account, then sign in. Demo account records (with locally hashed passwords) are held in this browser only; they are not secure production accounts.
4. Calendar events, generated results and section announcements are saved in browser storage for this preview. They do not synchronize between devices.
5. When the Python backend is configured, the API takes precedence for the existing supported workflows. New section-specific backend support (including Preschool developmental records and section-scoped announcements) must be completed and tested before production use.


## Four-section folder layout (updated 7 December 2026)

The main `index.html` remains at the project root and contains the school introduction and four section choices. Each section has its own role pages and feature folders:

- `preschool/admin`, `preschool/teacher`, `preschool/student`
- `lower-primary/admin`, `lower-primary/teacher`, `lower-primary/student`
- `upper-primary/admin`, `upper-primary/teacher`, `upper-primary/student`
- `college/admin`, `college/teacher` (common role selection), `college/class-teacher`, `college/subject-teacher`, `college/student`

The role-aware sidebar lists only that role's features. Profile, change-section and sign-out are kept in a separate bottom footer area. Shared CSS, JavaScript, assets and the Python backend stay at the root so all sections use one shared application foundation. No generic top-level Admin, Teacher or Student workspaces remain. See `FOLDER-STRUCTURE.md` for details.
