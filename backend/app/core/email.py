from email.message import EmailMessage
import logging
import smtplib

from app.core.config import settings

logger = logging.getLogger(__name__)


def send_password_reset_email(
    to_email: str,
    first_name: str,
    last_name: str,
    reset_token: str,
) -> bool:
    """Send password reset email via SMTP if configured, otherwise log link for dev."""
    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={reset_token}"

    if not settings.SMTP_HOST:
        logger.info(
            "Password reset requested for %s. Reset URL (dev): %s",
            to_email,
            reset_url,
        )
        return False

    sender = settings.EMAILS_FROM_EMAIL or settings.SMTP_USER or "noreply@rolematch.ai"
    msg = EmailMessage()
    msg["Subject"] = f"{settings.PROJECT_NAME} — Reset Your Password"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        f"Hi {first_name} {last_name},\n\n"
        f"We received a request to reset your password for {settings.PROJECT_NAME}.\n"
        f"Open the link below within {settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES} minutes "
        f"to set a new password:\n\n"
        f"{reset_url}\n\n"
        f"If you did not request this, you can safely ignore this email.\n"
    )

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
        server.starttls()
        if settings.SMTP_USER and settings.SMTP_PASSWORD:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)

    return True
