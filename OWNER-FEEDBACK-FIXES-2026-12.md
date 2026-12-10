# SAMS owner-feedback fixes — 9 December 2026

## Included
- Corrected launch splash targeting: the 5-second glitch/clean-logo sequence is restricted to the application homepage and role dashboard documents. Nested feature pages such as ResultCraft's `index.html`, result generators, login/signup, and other feature pages do not receive the splash.
- Repaired dashboard side-panel layout and navigation visibility, including a mobile drawer, backdrop, and single toggle handler.
- Replaced generic navigation symbols with title-matched SVG icons for results, attendance, learner progress, and directories while retaining the existing icon style.
- Made returned/rejected result draft cards open the appropriate examination or test ResultCraft editor.
- Draft loading now checks the browser's local workflow first and then the connected teacher-history endpoint, where configured.
- Correcting and resubmitting a local draft updates the original record, clears the rejection note, returns it to Admin review, and does not create a duplicate record.

## Verification and limitations
- JavaScript syntax checks passed for the changed files and the wider `js/` plus College Class Teacher JavaScript files.
- A local workflow test passed for create → admin reject → teacher edit/resubmit, confirming that the original result ID is retained and status returns to `pending_review`.
- The included Flask backend is still a static frontend/health server and does not implement the shared result database or authenticated result-review API. In a connected production deployment, the external API must implement `GET /api/teacher/results/history` and `PUT /api/teacher/results/:id` for server-side draft retrieval and editing. Without those endpoints, the edit/resubmit flow is verified in local demo mode only.
- Visual browser testing was not available in this build environment; please check desktop and mobile layouts in the target browser after deployment.
