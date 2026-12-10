"""Database models for Sternfield Academic Management System.

These models define persistent storage. API routes and authorization are added
separately; creating these tables does not by itself enable frontend workflows.
"""
from datetime import datetime, timezone

from . import db


def utcnow():
    return datetime.now(timezone.utc)


class Section(db.Model):
    __tablename__ = "sections"
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(180), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(30), nullable=False, index=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.id"), nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    email_verified_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class SchoolClass(db.Model):
    __tablename__ = "school_classes"
    __table_args__ = (
        db.UniqueConstraint("section_id", "class_name", "arm", name="uq_section_class_arm"),
    )
    id = db.Column(db.Integer, primary_key=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.id"), nullable=False, index=True)
    class_name = db.Column(db.String(80), nullable=False)
    arm = db.Column(db.String(40), nullable=False, default="A")
    is_active = db.Column(db.Boolean, nullable=False, default=True)


class Student(db.Model):
    __tablename__ = "students"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.id"), nullable=False, index=True)
    class_id = db.Column(db.Integer, db.ForeignKey("school_classes.id"), nullable=True, index=True)
    admission_number = db.Column(db.String(80), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(180), nullable=False)
    sex = db.Column(db.String(20))
    guardian_contacts = db.Column(db.JSON, nullable=False, default=list)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Subject(db.Model):
    __tablename__ = "subjects"
    __table_args__ = (db.UniqueConstraint("section_id", "name", name="uq_section_subject_name"),)
    id = db.Column(db.Integer, primary_key=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.id"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    code = db.Column(db.String(40))
    is_active = db.Column(db.Boolean, nullable=False, default=True)


class TeacherAssignment(db.Model):
    __tablename__ = "teacher_assignments"
    id = db.Column(db.Integer, primary_key=True)
    teacher_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    class_id = db.Column(db.Integer, db.ForeignKey("school_classes.id"), nullable=True, index=True)
    subject_id = db.Column(db.Integer, db.ForeignKey("subjects.id"), nullable=True, index=True)
    assignment_role = db.Column(db.String(30), nullable=False, default="subject_teacher")
    is_active = db.Column(db.Boolean, nullable=False, default=True)


class AttendanceSubmission(db.Model):
    __tablename__ = "attendance_submissions"
    id = db.Column(db.Integer, primary_key=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.id"), nullable=False, index=True)
    submitted_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    attendance_type = db.Column(db.String(30), nullable=False, index=True)  # class / subject / subject_register
    class_name = db.Column(db.String(80), nullable=False)
    arm = db.Column(db.String(40))
    subject = db.Column(db.String(120))
    attendance_date = db.Column(db.Date, nullable=True, index=True)
    term = db.Column(db.String(40))
    session = db.Column(db.String(40))
    payload = db.Column(db.JSON, nullable=False)
    submitted_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class ResultSubmission(db.Model):
    __tablename__ = "result_submissions"
    id = db.Column(db.Integer, primary_key=True)
    result_type = db.Column(db.String(20), nullable=False, index=True)  # test / exam
    status = db.Column(db.String(30), nullable=False, default="pending_review", index=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.id"), nullable=False, index=True)
    teacher_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    student_id = db.Column(db.Integer, db.ForeignKey("students.id"), nullable=True, index=True)
    reviewer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    student_name = db.Column(db.String(180), nullable=False)
    admission_number = db.Column(db.String(80), nullable=False, index=True)
    class_name = db.Column(db.String(80), nullable=False)
    arm = db.Column(db.String(40))
    academic_session = db.Column(db.String(40), nullable=False)
    term = db.Column(db.String(40), nullable=False)
    payload = db.Column(db.JSON, nullable=False)
    review_note = db.Column(db.Text)
    submitted_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    reviewed_at = db.Column(db.DateTime(timezone=True))
    published_at = db.Column(db.DateTime(timezone=True))


class CalendarEvent(db.Model):
    __tablename__ = "calendar_events"
    id = db.Column(db.Integer, primary_key=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.id"), nullable=True, index=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    title = db.Column(db.String(180), nullable=False)
    event_date = db.Column(db.Date, nullable=False, index=True)
    event_time = db.Column(db.String(40))
    category = db.Column(db.String(60))
    audience = db.Column(db.String(60))
    description = db.Column(db.Text)
    is_published = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Broadcast(db.Model):
    __tablename__ = "broadcasts"
    id = db.Column(db.Integer, primary_key=True)
    section_id = db.Column(db.Integer, db.ForeignKey("sections.id"), nullable=True, index=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    title = db.Column(db.String(180), nullable=False)
    message = db.Column(db.Text, nullable=False)
    audience = db.Column(db.String(60), nullable=False, default="school")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class Message(db.Model):
    __tablename__ = "messages"
    id = db.Column(db.Integer, primary_key=True)
    sender_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    recipient_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    broadcast_id = db.Column(db.Integer, db.ForeignKey("broadcasts.id"), nullable=True, index=True)
    subject = db.Column(db.String(180))
    body = db.Column(db.Text, nullable=False)
    read_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class UserData(db.Model):
    __tablename__ = "user_data"
    __table_args__ = (db.UniqueConstraint("user_id", "data_key", name="uq_user_data_key"),)
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    data_key = db.Column(db.String(120), nullable=False)
    value = db.Column(db.JSON, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class EmailVerification(db.Model):
    __tablename__ = "email_verifications"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    code_hash = db.Column(db.String(64), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False, index=True)
    last_sent_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    attempts = db.Column(db.Integer, nullable=False, default=0)
    consumed_at = db.Column(db.DateTime(timezone=True))


class PasswordReset(db.Model):
    __tablename__ = "password_resets"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    code_hash = db.Column(db.String(64), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False, index=True)
    last_sent_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    attempts = db.Column(db.Integer, nullable=False, default=0)
    consumed_at = db.Column(db.DateTime(timezone=True))
