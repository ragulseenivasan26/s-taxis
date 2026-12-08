"""
Sends the email-OTP code. Uses plain SMTP (works with a Gmail "App
Password" — myaccount.google.com/apppasswords — free, no new signup).

Swap for a transactional provider (Brevo, SES, etc.) later if deliverability
or volume becomes a problem; the function signature below is the only thing
callers depend on.
"""
import smtplib
from email.mime.text import MIMEText

from app.core.config import get_settings


def send_otp_email(to_email: str, code: str) -> None:
    settings = get_settings()
    if not settings.smtp_username or not settings.smtp_password:
        raise RuntimeError(
            "SMTP is not configured. Set SMTP_USERNAME/SMTP_PASSWORD "
            "(and SMTP_FROM_EMAIL) in .env — see README.md for the Gmail "
            "App Password setup steps."
        )

    subject = "Your S-TAXI login code"
    body = (
        f"Your S-TAXI login code is: {code}\n\n"
        f"This code expires in {settings.email_otp_expiry_minutes} minutes. "
        "If you didn't request this, you can ignore this email."
    )
    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from_email or settings.smtp_username
    msg["To"] = to_email

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as server:
        server.starttls()
        server.login(settings.smtp_username, settings.smtp_password)
        server.sendmail(msg["From"], [to_email], msg.as_string())
