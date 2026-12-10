"""Sternfield SAMS frontend server and health endpoint.

This prepared server does not yet implement shared authentication or a
persistent school database. Existing demo data remains browser-local.
"""
from pathlib import Path
from flask import Flask, jsonify, send_from_directory, abort

PROJECT_ROOT = Path(__file__).resolve().parents[2]
BLOCKED = {"backend", ".git", "node_modules", "__pycache__"}
BLOCKED_EXTENSIONS = {".py", ".pyc", ".db", ".sqlite", ".sqlite3", ".env", ".secret", ".log"}

def create_app():
    app = Flask(__name__, static_folder=None)

    @app.get("/api/health")
    def health():
        return jsonify({
            "ok": True,
            "service": "sternfield-sams",
            "backend": "flask",
            "database": None,
            "storage": "browser-localStorage",
            "ready_for_public_data_backend": False
        })

    @app.get("/")
    def home():
        return send_from_directory(PROJECT_ROOT, "index.html")

    @app.get("/<path:filename>")
    def frontend(filename):
        parts = Path(filename).parts
        if not parts or any(part.startswith(".") for part in parts):
            abort(404)
        if parts[0] in BLOCKED or Path(filename).suffix.lower() in BLOCKED_EXTENSIONS:
            abort(404)
        response = send_from_directory(PROJECT_ROOT, filename)
        if Path(filename).suffix.lower() in {".html", ".js", ".css", ".json", ".webmanifest"}:
            response.headers["Cache-Control"] = "no-cache"
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

    @app.errorhandler(404)
    def missing(_error):
        return jsonify({"ok": False, "message": "Page or endpoint not found."}), 404

    return app
