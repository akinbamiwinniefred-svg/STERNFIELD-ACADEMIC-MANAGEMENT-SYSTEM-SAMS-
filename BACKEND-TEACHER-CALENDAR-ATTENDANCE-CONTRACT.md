# SAMS teacher roles and backend integration contract

## Teacher role selection
The portal now routes Teacher to `teacher/role-selection.html`.
- Class Teacher: `teacher/dashboard.html`
- Subject Teacher: `college/subject-teacher/dashboard.html`
The selected role is only a UI hint. The backend must authenticate the teacher and return the authoritative role and assigned classes/subjects. Never trust a role supplied by the browser.

## Class Teacher features
- Dashboard
- Mark Class Attendance (implemented to match school paper register: P / A / L / E status, name, admission number, sex, remark, officer signature, daily summary)
- Generate Results -> Examination Result (existing ResultCraft) or Test Result (new test-only generator)
- View School Calendar
- My Profile

## Subject Teacher features
- Dashboard
- Mark Subject Attendance (same status model plus subject + period; stored separately so it does not inflate whole-school headcount)
- View School Calendar
- My Profile
- No result generation for subject teachers.

## Calendar endpoints
- `GET /api/calendar` -> `{ events: [{ id, title, date, time, category, audience, description }] }`
- `POST /api/admin/calendar` -> create event
- `PUT /api/admin/calendar/:id` -> update event
- `DELETE /api/admin/calendar/:id` -> delete event
Only Admin may create, edit or delete school-wide calendar events. Teachers may read published events.

Until `SAMS_CONFIG.API_BASE_URL` is configured, the calendar uses localStorage for a single-browser demonstration only. This is not a shared database. When the backend URL is configured, the service layer uses the API.

## Attendance endpoints
Class and subject attendance screens now match the school’s paper registers (No., Name of Pupil, Adm. No, Sex, daily status, remark, checking officer).

- `POST /api/attendance/class` -> save submitted class attendance  
  Body shape:
  ```json
  {
    "type": "class",
    "class": "JSS1",
    "arm": "A",
    "term": "1",
    "date": "2026-11-12",
    "officer": "Mr. Adebayo",
    "records": [
      { "studentId": "1", "name": "…", "admissionNumber": "…", "sex": "M", "status": "P", "remark": "" }
    ],
    "summary": { "present": 8, "absent": 1, "late": 1, "onRoll": 10 }
  }
  ```
- `POST /api/attendance/subject` -> legacy daily subject-attendance format, if the school later chooses a dated daily subject register. This is not the endpoint used by the current 11-week Subject Teacher form; see the weekly-register endpoints below.
- `GET /api/admin/attendance/summary?date=YYYY-MM-DD` -> `{ present, absent, late, recordsCount, records: [...] }`

Admin’s school-wide totals must be calculated from **class attendance only**. Subject attendance must be reported separately and must not be added to whole-school headcount, to prevent duplicate counting.

Status codes used in the UI: **P** = Present, **A** = Absent, **L** = Late, **E** = Excused.

## Test result endpoint
- `POST /api/teacher/test-results` -> submit test-only result payload from `college/class-teacher/test-result.html`.
- Backend must verify teacher role, assigned class, assigned subject/student scope and result submission permissions.
- Subject Teachers must be denied access to all result-generation endpoints.
- Existing examination ResultCraft workflow remains separate.

## Configuration
Copy `sams-api-config.example.js` to the appropriate served config file and set `window.SAMS_CONFIG.API_BASE_URL` to the backend base URL. The shared frontend adapter is `js/sams-services.js`.

## Security and data handling
- Server-side authentication and authorization are mandatory.
- Derive teacher identity from the authenticated session, not request body fields.
- Validate dates, class/arm assignments, student membership, score limits and duplicate submissions on the server.
- Use HTTPS and secure session cookies.
- Do not treat localStorage as a permanent database.


## Subject Teacher weekly register (current frontend form)
The Subject Teacher page records an 11-week × 5-day register, not a dated daily form. To preserve that information without inventing calendar dates, the frontend uses these endpoints when `SAMS_CONFIG.API_BASE_URL` is configured:
- `POST /api/attendance/subject-register` -> save the submitted weekly register. Body includes `subject`, `class`, `arm`, `session`, `weeks`, `daysPerWeek`, `records` (each student has an `attendance` matrix and score fields), and `submittedAt`.
- `GET /api/admin/attendance/subject-registers?submittedDate=YYYY-MM-DD` -> return `{ submissionsCount, records }`, where each record includes `studentName`, `admissionNo`, `className`, `arm`, `subject`, and aggregate `present`, `absent`, `late`, `excused`, and `markedDays` counts for that register. `submittedDate` refers to the submission date, not the date of each mark.

These are additional endpoints the backend partner must implement for the current weekly register. They are separate from the existing daily `/api/attendance/subject` contract. Subject attendance must remain excluded from whole-school totals.
