# SAMS teacher-to-admin result workflow

## Frontend workflow
1. A signed-in teacher completes a student's result in `college/class-teacher/resultcraft/`.
2. The teacher selects **Send result to Admin for review**.
3. The result is submitted to `POST /api/teacher/results` and receives a server-generated ID/reference.
4. The Admin > Publish Results page loads pending submissions from `GET /api/admin/results?status=pending_review`.
5. The administrator previews and approves or rejects a submission using `POST /api/admin/results/:id/review` with `{ "decision": "approve" | "reject", "note": "..." }`.
6. Approved results appear in the **Approved results · Ready to publish** queue.
7. The administrator selects **Publish to student**, calling `POST /api/admin/results/:id/publish`.
8. Published results appear in the history and can then be made available through the student result endpoint.

## API response expectations
List endpoints should return `{ "items": [...] }` (or `{ "results": [...] }`). Each result should include `id`, `status`, `student` (`name`, `admissionNumber`, `classLevel`, `classArm`), `academic` (`session`, `term`), and the submitted result payload. Published items should include `publishedAt`.

## Configure API URL
The adapter defaults to same-origin requests. If the backend is hosted separately, edit `college/class-teacher/resultcraft/sams-api-config.js` and set `API_BASE_URL`; it is already loaded before `sams-api.js` in both pages. Configure HTTPS and credentialed CORS on the backend if using secure cookie sessions.

## Security requirements
- Authenticate every request using secure server-managed sessions or a suitable token flow.
- `POST /api/teacher/results` must derive teacher identity from the authenticated session, not from a submitted teacher ID.
- Validate that the teacher is assigned to the submitted class/arm and is allowed to submit results for that student and term.
- Only authorised administrators can list all submissions, review, reject, or publish.
- Publishing must be a separate action after approval; students must not see pending or rejected records.
- Validate score limits, admission number, class, term, session, and all submitted fields on the server. Do not trust browser-calculated totals or grades.
- Store result data in the server database. Do not use localStorage as a shared database.


## School logo on each result
Teachers can upload a PNG, JPG, WEBP or SVG school logo in the ResultCraft form. The live report preview and printed/PDF result use that logo. The selected logo is remembered in that browser for later result entries, and its data URL is included as `school.logoDataUrl` in the teacher submission payload so the backend can store it with that specific result. The upload is limited to 2 MB; the default `college/class-teacher/resultcraft/assets/school-logo.jpg` is used when no custom logo is selected.


## Separate Test and Examination results

- Examination generator submits to `POST /api/teacher/results` and includes both test/continuous-assessment and examination scores in its total.
- Test generator is a full ResultCraft-style report but contains test scores only; it retains First Term, Second Term and Third Term selection and submits to `POST /api/teacher/test-results`.
- Admin examination workflow uses `/api/admin/results`; the separate Test Results page uses `/api/admin/test-results`. Each endpoint family supports `?status=pending_review`, `?status=approved`, and `?status=published`, plus `/:id/review` and `/:id/publish`.
- Store result type explicitly (`test` or `exam`) and keep the records separate. The server must verify teacher/admin roles, admission number, and student ownership. Student portal should query and display the two result types separately after publication.
- The browser cannot provide shared multi-device submissions without the real backend. Configure the API before expecting Admin to receive submissions.
