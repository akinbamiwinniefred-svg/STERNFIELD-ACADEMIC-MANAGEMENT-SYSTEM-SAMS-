"""Sternfield SAMS Flask application with PostgreSQL and authentication."""

import os
import smtplib
import ssl
import secrets
import hashlib
import hmac
from email.message import EmailMessage
from pathlib import Path
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from flask import Flask, jsonify, send_from_directory, abort, request, session
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import URL, text
from werkzeug.security import generate_password_hash, check_password_hash

PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")

db = SQLAlchemy()

BLOCKED = {"backend", ".git", "node_modules", "__pycache__"}
BLOCKED_EXTENSIONS = {".py", ".pyc", ".db", ".sqlite", ".sqlite3", ".env", ".secret", ".log"}
VALID_SECTIONS = {"preschool", "lower-primary", "upper-primary", "college"}
SECTION_NAMES = {
    "preschool": "Preschool",
    "lower-primary": "Lower Primary",
    "upper-primary": "Upper Primary",
    "college": "College",
}
VALID_ROLES = {"admin", "teacher", "student"}


def _json_error(message, status):
    return jsonify({"ok": False, "message": message}), status


def _section_code(value):
    code = str(value or "college").strip().lower()
    return code if code in VALID_SECTIONS else None


def _teacher_role(user):
    from .models import TeacherAssignment
    assignments = TeacherAssignment.query.filter_by(teacher_id=user.id, is_active=True).all()
    roles = {a.assignment_role for a in assignments}
    if "subject_teacher" in roles:
        return "subject"
    return "class"


def _user_payload(user):
    from .models import Section
    section = Section.query.get(user.section_id) if user.section_id else None
    teacher_role = _teacher_role(user) if user.role == "teacher" else None
    return {
        "id": user.id,
        "role": user.role,
        "email": user.email,
        "fullName": user.full_name,
        "section": section.code if section else "college",
        "teacherRole": teacher_role,
        "isSubjectTeacher": teacher_role == "subject",
        "isClassTeacher": teacher_role != "subject",
    }



def _utcnow():
    return datetime.now(timezone.utc)


def _otp_hash(code):
    secret = os.getenv("FLASK_SECRET_KEY", "").encode("utf-8")
    return hmac.new(secret, code.encode("ascii"), hashlib.sha256).hexdigest()


def _send_sams_email(recipient, subject, body):
    """Send a plain-text email through the configured SMTP server."""
    host = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    port = int(os.getenv("SMTP_PORT", "587"))
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "").replace(" ", "").strip()
    from_email = os.getenv("SMTP_FROM_EMAIL", username).strip()
    use_tls = os.getenv("SMTP_USE_TLS", "true").strip().lower() in {"1", "true", "yes", "on"}

    if not all((host, username, password, from_email)):
        raise RuntimeError("SMTP settings are incomplete. Check the SMTP settings in your private .env file.")
    if not use_tls:
        raise RuntimeError("SMTP_USE_TLS must be enabled for this Gmail SMTP configuration.")

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = f"Sternfield SAMS <{from_email}>"
    message["To"] = recipient
    message.set_content(body)

    context = ssl.create_default_context()
    with smtplib.SMTP(host, port, timeout=25) as server:
        server.ehlo()
        server.starttls(context=context)
        server.ehlo()
        server.login(username, password)
        server.send_message(message)


def _send_verification_code(user, code):
    _send_sams_email(
        user.email,
        "Verify your Sternfield SAMS email",
        "Hello " + user.full_name + ",\n\n"
        "Your Sternfield Academic Management System (SAMS) verification code is: " + code + "\n\n"
        "This code expires in 10 minutes and can only be used once. If you did not create this account, you can ignore this email.\n\n"
        "Sternfield SAMS",
    )

def _send_password_reset_code(user, code):
    _send_sams_email(
        user.email,
        "Reset your Sternfield SAMS password",
        "Hello " + user.full_name + ",\\n\\n"
        "Your Sternfield Academic Management System (SAMS) password-reset code is: " + code + "\\n\\n"
        "This code expires in 10 minutes and can only be used once. If you did not request a password reset, you can ignore this email. Your current password will remain unchanged.\\n\\n"
        "Sternfield SAMS",
    )


def create_app():
    app = Flask(__name__, static_folder=None)

    required_settings = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD"]
    missing = [key for key in required_settings if not os.getenv(key)]
    if missing:
        raise RuntimeError("Missing database settings in .env: " + ", ".join(missing))

    database_url = URL.create(
        drivername="postgresql+psycopg",
        username=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT")),
        database=os.getenv("DB_NAME"),
    )

    secret_key = os.getenv("FLASK_SECRET_KEY")
    if not secret_key:
        raise RuntimeError("Add FLASK_SECRET_KEY to your private .env file before starting SAMS.")
    app.config.update(
        SECRET_KEY=secret_key,
        SQLALCHEMY_DATABASE_URI=database_url,
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        SQLALCHEMY_ENGINE_OPTIONS={"pool_pre_ping": True},
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.getenv("COOKIE_SECURE", "false").lower() == "true",
        PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
    )
    db.init_app(app)
    from . import models  # noqa: F401

    @app.cli.command("init-db")
    def init_db_command():
        with app.app_context():
            db.create_all()
        print("SAMS database tables created successfully.")

    @app.cli.command("mark-legacy-users-verified")
    def mark_legacy_users_verified_command():
        """Preserve accounts created before OTP was enabled."""
        from .models import User, EmailVerification
        now = _utcnow()
        updated = 0
        with app.app_context():
            for user in User.query.filter(User.email_verified_at.is_(None)).all():
                pending = EmailVerification.query.filter_by(user_id=user.id).first()
                if pending is None:
                    user.email_verified_at = now
                    updated += 1
            db.session.commit()
        print(f"Marked {updated} existing SAMS account(s) as previously verified.")

    @app.get("/api/health")
    def health():
        try:
            with db.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
            return jsonify({"ok": True, "service": "sternfield-sams", "backend": "flask", "database": "connected", "storage": "postgresql"})
        except Exception:
            app.logger.exception("Database health check failed")
            return jsonify({"ok": False, "service": "sternfield-sams", "database": "disconnected", "message": "Database connection failed."}), 503

    @app.post("/api/auth/signup")
    def signup():
        from .models import Section, User, Student, TeacherAssignment, EmailVerification
        data = request.get_json(silent=True) or {}
        role = str(data.get("role", "")).strip().lower()
        section_code = _section_code(data.get("section"))
        teacher_role = str(data.get("teacherRole", "class")).strip().lower()
        full_name = str(data.get("fullName", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        admission_number = str(data.get("admissionNumber", "")).strip()

        if role not in VALID_ROLES or not section_code:
            return _json_error("Choose a valid role and school section.", 400)
        if not full_name or len(full_name) > 180:
            return _json_error("Enter your full name.", 400)
        if len(email) > 255 or "@" not in email or any(ch in email for ch in "\r\n"):
            return _json_error("Enter a valid email address.", 400)
        if len(password) < 8 or len(password) > 200:
            return _json_error("Your password must contain at least 8 characters.", 400)
        if role == "student" and not admission_number:
            return _json_error("Enter the student admission number.", 400)
        if role == "teacher":
            if teacher_role not in {"class", "subject"}:
                return _json_error("Choose a valid teacher role.", 400)
            if teacher_role == "subject" and section_code != "college":
                return _json_error("Subject Teacher registration is currently available only in College.", 400)
        if User.query.filter_by(email=email).first():
            return _json_error("An account with this email already exists. Please sign in or use the verification resend option.", 409)
        if role == "admin" and User.query.filter_by(role="admin").first():
            return _json_error("The first administrator account has already been created. Additional administrators must be added by an existing administrator.", 403)
        if role == "student" and Student.query.filter_by(admission_number=admission_number).first():
            return _json_error("That admission number is already registered. Please contact the school office.", 409)

        # Generate and store only a keyed hash of the OTP; never store the code itself.
        code = f"{secrets.randbelow(900000) + 100000:06d}"
        now = _utcnow()
        section = Section.query.filter_by(code=section_code).first()
        if section is None:
            section = Section(code=section_code, name=SECTION_NAMES[section_code], is_active=True)
            db.session.add(section)
            db.session.flush()

        user = User(
            email=email,
            full_name=full_name,
            password_hash=generate_password_hash(password),
            role=role,
            section_id=section.id,
            is_active=True,
            email_verified_at=None,
        )
        db.session.add(user)
        db.session.flush()

        if role == "student":
            db.session.add(Student(
                user_id=user.id,
                section_id=section.id,
                admission_number=admission_number,
                full_name=full_name,
                guardian_contacts=[],
                is_active=True,
            ))
        elif role == "teacher":
            db.session.add(TeacherAssignment(
                teacher_id=user.id,
                assignment_role="subject_teacher" if teacher_role == "subject" else "class_teacher",
                is_active=True,
            ))

        verification = EmailVerification(
            user_id=user.id,
            code_hash=_otp_hash(code),
            created_at=now,
            expires_at=now + timedelta(minutes=10),
            last_sent_at=now,
            attempts=0,
            consumed_at=None,
        )
        db.session.add(verification)
        try:
            db.session.flush()
            _send_verification_code(user, code)
            db.session.commit()
        except Exception:
            db.session.rollback()
            app.logger.exception("SAMS signup verification email could not be sent")
            return _json_error("SAMS could not send the verification email. Check the SMTP configuration and try signing up again.", 503)

        session.clear()
        return jsonify({
            "ok": True,
            "verification_required": True,
            "email": email,
            "message": "Your account has been created. Enter the six-digit code sent to your email to verify it.",
        }), 201

    @app.post("/api/auth/verify-email")
    def verify_email():
        from .models import User, EmailVerification
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        code = str(data.get("code", "")).strip()
        if not email or len(code) != 6 or not code.isdigit():
            return _json_error("Enter the six-digit verification code sent to your email.", 400)
        user = User.query.filter_by(email=email, is_active=True).first()
        if not user:
            return _json_error("The verification details are invalid or have expired.", 400)
        if user.email_verified_at is not None:
            session.clear()
            session["user_id"] = user.id
            session.permanent = True
            return jsonify({"ok": True, "message": "Your email is already verified.", "user": _user_payload(user)})
        verification = EmailVerification.query.filter_by(user_id=user.id).first()
        now = _utcnow()
        if not verification or verification.consumed_at is not None or verification.expires_at <= now:
            return _json_error("This verification code has expired. Request a new code and try again.", 400)
        if verification.attempts >= 5:
            return _json_error("Too many incorrect attempts. Request a new verification code.", 429)
        if not hmac.compare_digest(verification.code_hash, _otp_hash(code)):
            verification.attempts += 1
            db.session.commit()
            return _json_error("That verification code is incorrect. Please try again.", 400)
        verification.consumed_at = now
        user.email_verified_at = now
        db.session.commit()
        session.clear()
        session["user_id"] = user.id
        session.permanent = True
        return jsonify({"ok": True, "message": "Email verified successfully.", "user": _user_payload(user)})

    @app.post("/api/auth/resend-verification")
    def resend_verification():
        from .models import User, EmailVerification
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        user = User.query.filter_by(email=email, is_active=True).first() if email else None
        if not user:
            return _json_error("If an unverified account exists for that email, a new code can be sent.", 200)
        if user.email_verified_at is not None:
            return jsonify({"ok": True, "message": "This email address is already verified."})
        verification = EmailVerification.query.filter_by(user_id=user.id).first()
        if not verification:
            return _json_error("A verification request was not found. Please contact the school office.", 404)
        now = _utcnow()
        wait_seconds = 60 - int((now - verification.last_sent_at).total_seconds())
        if wait_seconds > 0:
            return _json_error(f"Please wait {wait_seconds} seconds before requesting another code.", 429)
        code = f"{secrets.randbelow(900000) + 100000:06d}"
        verification.code_hash = _otp_hash(code)
        verification.created_at = now
        verification.expires_at = now + timedelta(minutes=10)
        verification.last_sent_at = now
        verification.attempts = 0
        verification.consumed_at = None
        try:
            _send_verification_code(user, code)
            db.session.commit()
        except Exception:
            db.session.rollback()
            app.logger.exception("SAMS verification resend email could not be sent")
            return _json_error("SAMS could not send a new verification email. Please try again later.", 503)
        return jsonify({"ok": True, "message": "A new verification code has been sent to your email."})

    @app.post("/api/auth/forgot-password")
    def forgot_password():
        from .models import User, PasswordReset
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        if not email or len(email) > 255 or "@" not in email or any(ch in email for ch in "\r\n"):
            return _json_error("Enter a valid email address.", 400)

        # Always return the same public response so account existence is not disclosed.
        generic_message = "If an active, verified SAMS account exists for that email, a password-reset code will be sent."
        user = User.query.filter_by(email=email, is_active=True).first()
        if not user or user.email_verified_at is None:
            return jsonify({"ok": True, "message": generic_message})

        now = _utcnow()
        reset = PasswordReset.query.filter_by(user_id=user.id).first()
        if reset and reset.last_sent_at and (now - reset.last_sent_at).total_seconds() < 60:
            return jsonify({"ok": True, "message": generic_message})

        code = f"{secrets.randbelow(1_000_000):06d}"
        if reset is None:
            reset = PasswordReset(user_id=user.id)
            db.session.add(reset)
        reset.code_hash = _otp_hash(code)
        reset.created_at = now
        reset.expires_at = now + timedelta(minutes=10)
        reset.last_sent_at = now
        reset.attempts = 0
        reset.consumed_at = None
        try:
            _send_password_reset_code(user, code)
            db.session.commit()
        except Exception:
            db.session.rollback()
            app.logger.exception("SAMS password-reset email could not be sent")
            return _json_error("SAMS could not send a password-reset email. Please try again later.", 503)
        return jsonify({"ok": True, "message": generic_message})

    @app.post("/api/auth/reset-password")
    def reset_password():
        from .models import User, PasswordReset
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        code = str(data.get("code", "")).strip()
        new_password = str(data.get("newPassword", ""))
        if not email or len(code) != 6 or not code.isdigit():
            return _json_error("Enter your email address and the six-digit reset code.", 400)
        if len(new_password) < 8 or len(new_password) > 200:
            return _json_error("Your new password must contain between 8 and 200 characters.", 400)

        user = User.query.filter_by(email=email, is_active=True).first()
        reset = PasswordReset.query.filter_by(user_id=user.id).first() if user else None
        now = _utcnow()
        if not user or user.email_verified_at is None or not reset or reset.consumed_at is not None or reset.expires_at <= now:
            return _json_error("The reset code is invalid or has expired. Request a new code.", 400)
        if reset.attempts >= 5:
            return _json_error("Too many incorrect attempts. Request a new reset code.", 429)
        if not hmac.compare_digest(reset.code_hash, _otp_hash(code)):
            reset.attempts += 1
            db.session.commit()
            return _json_error("The reset code is incorrect. Please try again.", 400)

        user.password_hash = generate_password_hash(new_password)
        reset.consumed_at = now
        db.session.commit()
        return jsonify({"ok": True, "message": "Your password has been reset. You can now sign in with your new password."})

    @app.post("/api/auth/login")
    def login():
        from .models import User, Section, Student
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        role = str(data.get("role", "")).strip().lower()
        section_code = _section_code(data.get("section"))
        admission_number = str(data.get("admissionNumber", "")).strip()
        teacher_role = str(data.get("teacherRole", "class")).strip().lower()

        if not email or not password or role not in VALID_ROLES or not section_code:
            return _json_error("Enter your login details and select the correct school section.", 400)
        user = User.query.filter_by(email=email, role=role, is_active=True).first()
        if not user or not check_password_hash(user.password_hash, password):
            return _json_error("Email or password is incorrect for this portal.", 401)
        if user.email_verified_at is None:
            return _json_error("Please verify your email address before signing in. Check your inbox for the six-digit code.", 403)
        section = Section.query.get(user.section_id) if user.section_id else None
        if not section or section.code != section_code:
            return _json_error("This account belongs to a different school section. Select the correct section.", 403)
        if role == "student":
            student = Student.query.filter_by(user_id=user.id).first()
            if not student or not admission_number or student.admission_number.lower() != admission_number.lower():
                return _json_error("The admission number does not match this student account.", 401)
        if role == "teacher" and teacher_role != _teacher_role(user):
            return _json_error("Choose the correct Teacher or Subject Teacher login page.", 403)

        session.clear()
        session["user_id"] = user.id
        session.permanent = True
        return jsonify({"ok": True, "user": _user_payload(user)})

    @app.get("/api/auth/me")
    def auth_me():
        from .models import User
        user_id = session.get("user_id")
        user = db.session.get(User, user_id) if user_id else None
        if not user or not user.is_active:
            session.clear()
            return _json_error("Please sign in.", 401)
        return jsonify({"user": _user_payload(user)})

    @app.post("/api/auth/logout")
    def logout():
        session.clear()
        return jsonify({"ok": True})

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
