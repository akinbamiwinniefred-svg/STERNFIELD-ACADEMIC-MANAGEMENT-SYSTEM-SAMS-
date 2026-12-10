# Sternfield SAMS local server

## Windows / VS Code (recommended)

1. Extract the ZIP.
2. Open the main `STERNFIELD ACADEMIC MANAGEMENT SYSTEM (SAMS)` folder in VS Code.
3. Open Terminal → New Terminal.
4. Run these commands one at a time:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
py run.py
```

Then open **http://127.0.0.1:5000**. Health check: **http://127.0.0.1:5000/api/health**.

You can also double-click `start-sams.bat`; it creates the environment, installs packages and starts the server.

## Important current storage limitation

This is the prepared local web server, not yet a production account/data backend. Existing SAMS demonstration features continue to use browser `localStorage` / `sessionStorage`. That data belongs to the browser and device where it was entered; it is not synchronized between users. The Flask service currently serves the frontend and reports server health. Authentication, shared school records and a persistent database must be connected and tested before public deployment.

## Port

Default local port is `5000`. To use another port, set the `PORT` environment variable before starting the server.
