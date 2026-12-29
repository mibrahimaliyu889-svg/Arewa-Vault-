"""Standard Playwright runner with respectful rate limiting, human-in-the-loop verification pause, and per-slot IMAP OTP lookup.

NOTE: This runner intentionally does NOT implement CAPTCHA bypassing or anti-bot evasion.
When a CAPTCHA or verification challenge is encountered, it pauses the task and notifies
the operator so verification can be completed manually.
"""

from __future__ import annotations

import random
import re
import time
from typing import Optional

from imap_tools import AND, MailBox
from playwright.sync_api import Page, sync_playwright

OTP_PATTERN = re.compile(r"\b(\d{4,8})\b")

CAPTCHA_INDICATORS = (
    "recaptcha",
    "hcaptcha",
    "turnstile",
    "i'm not a robot",
    "verify you are human",
    "security check",
)


def detect_identifier_kind(identifier: str) -> str:
    value = (identifier or "").strip()
    if re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", value):
        return "email"
    if re.match(r"^\+?[0-9][0-9\s\-()]{6,}$", value):
        return "phone"
    return "username"


def wait_respectful_delay(min_sec: int = 55, max_sec: int = 140) -> int:
    delay = random.randint(min_sec, max(min_sec, max_sec))
    time.sleep(delay)
    return delay


def detect_verification_challenge(page: Page) -> bool:
    """Return True if a page displays a CAPTCHA or manual verification gate."""
    try:
        content = page.content().lower()
        return any(marker in content for marker in CAPTCHA_INDICATORS)
    except Exception:
        return False


def fill_login_identifier(page: Page, identifier: str) -> str:
    """Smartly detect email, phone, or username input fields and populate the matching control."""
    kind = detect_identifier_kind(identifier)
    if kind == "email":
        locator = page.locator(
            'input[type="email"], input[name*="email" i], input[autocomplete="email"]'
        ).first
    elif kind == "phone":
        locator = page.locator(
            'input[type="tel"], input[name*="phone" i], input[name*="mobile" i]'
        ).first
    else:
        locator = page.locator(
            'input[name*="user" i], input[autocomplete="username"], input[type="text"]'
        ).first

    locator.wait_for(state="visible", timeout=12000)
    locator.fill(identifier)
    return kind


def fetch_latest_otp_from_imap(
    email_address: str,
    imap_app_password: str,
    imap_host: str = "imap.gmail.com",
    subject_hint: str = "",
    timeout_seconds: int = 30,
) -> Optional[str]:
    """Read the latest verification code exclusively from the slot's own email inbox via IMAP."""
    if not email_address or not imap_app_password:
        return None

    deadline = time.time() + timeout_seconds
    while time.time() < deadline:
        try:
            with MailBox(imap_host).login(email_address, imap_app_password) as mailbox:
                criteria = AND(seen=False)
                for msg in mailbox.fetch(criteria, limit=5, reverse=True):
                    subject = (msg.subject or "").lower()
                    body = (msg.text or msg.html or "")
                    if subject_hint and subject_hint.lower() not in subject:
                        continue
                    match = OTP_PATTERN.search(body)
                    if match:
                        return match.group(1)
        except Exception:
            pass
        time.sleep(4)
    return None


def open_and_check_login_page(url: str, identifier: str, headless: bool = True) -> dict[str, object]:
    """Example compliant session check that pauses whenever manual verification is required."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=headless)
        context = browser.new_context()
        page = context.new_page()
        page.goto(url, wait_until="domcontentloaded", timeout=30000)

        if detect_verification_challenge(page):
            browser.close()
            return {
                "status": "paused_verification",
                "message": "Manual CAPTCHA/verification required before proceeding.",
            }

        kind = fill_login_identifier(page, identifier)
        browser.close()
        return {"status": "ready", "detected_field": kind}
