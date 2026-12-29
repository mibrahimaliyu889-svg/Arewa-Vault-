"""Persistent SQLite + Fernet AES encrypted vault for 24/7 cloud hosts."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from pathlib import Path
from typing import Any

from cryptography.fernet import Fernet, InvalidToken

STORAGE_DIR = Path(os.environ.get("STORAGE_DIR", "./storage")).resolve()
STORAGE_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = STORAGE_DIR / "vault.db"


def _derive_fernet_key() -> tuple[Fernet, str]:
    """Derive Fernet key strictly from STORAGE_ENCRYPTION_KEY or ephemeral memory fallback."""
    env_key = os.environ.get("STORAGE_ENCRYPTION_KEY", "").strip()
    if env_key:
        digest = hashlib.sha256(env_key.encode("utf-8")).digest()
        return Fernet(base64.urlsafe_b64encode(digest)), "env"
    return Fernet(Fernet.generate_key()), "ephemeral"


FERNET, KEY_SOURCE = _derive_fernet_key()


def encrypt_value(plain: str) -> str:
    value = (plain or "").strip()
    if not value:
        return ""
    return FERNET.encrypt(value.encode("utf-8")).decode("utf-8")


def decrypt_value(token: str) -> str:
    if not token:
        return ""
    try:
        return FERNET.decrypt(token.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return ""


def _sha256_salted(password: str, salt: str) -> str:
    return hashlib.sha256(f"{salt}:{password}".encode("utf-8")).hexdigest()


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS kv_store (
                key TEXT PRIMARY KEY,
                value_enc TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                created_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS account_slots (
                module_id TEXT NOT NULL,
                slot_index INTEGER NOT NULL,
                platform_id TEXT NOT NULL,
                identifier TEXT DEFAULT '',
                password_enc TEXT DEFAULT '',
                imap_password_enc TEXT DEFAULT '',
                affiliate_network TEXT DEFAULT '',
                affiliate_url TEXT DEFAULT '',
                account_label TEXT DEFAULT '',
                status TEXT DEFAULT 'empty',
                note TEXT DEFAULT '',
                updated_at INTEGER NOT NULL,
                PRIMARY KEY (module_id, slot_index)
            );
            CREATE TABLE IF NOT EXISTS ai_slots (
                slot_index INTEGER PRIMARY KEY,
                provider TEXT NOT NULL,
                model TEXT NOT NULL,
                api_key_enc TEXT DEFAULT '',
                enabled INTEGER DEFAULT 1,
                last_error TEXT DEFAULT '',
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS evm_wallets (
                slot_index INTEGER PRIMARY KEY,
                address TEXT DEFAULT '',
                network_id TEXT DEFAULT 'sepolia',
                label TEXT DEFAULT '',
                private_key_enc TEXT DEFAULT '',
                mnemonic_enc TEXT DEFAULT '',
                created_at INTEGER DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS leads (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_name TEXT NOT NULL,
                niche TEXT NOT NULL,
                city TEXT NOT NULL,
                source_platform TEXT DEFAULT 'Google Maps',
                contact_email TEXT DEFAULT '',
                phone TEXT DEFAULT '',
                website TEXT DEFAULT '',
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS ledger (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                module_id TEXT NOT NULL,
                platform TEXT NOT NULL,
                summary_en TEXT NOT NULL,
                summary_ha TEXT NOT NULL,
                amount_usd REAL DEFAULT 0.0,
                status TEXT DEFAULT 'completed',
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS diagnostics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                module_id TEXT NOT NULL,
                target TEXT NOT NULL,
                error_message TEXT NOT NULL,
                proposed_patch TEXT DEFAULT '',
                status TEXT DEFAULT 'open',
                created_at INTEGER NOT NULL
            );
            """
        )
        # Seed defaults if missing
        now = int(time.time())
        default_ai = [
            (1, "gemini", "gemini-2.5-flash"),
            (2, "openrouter", "meta-llama/llama-3.3-70b-instruct:free"),
            (3, "openrouter", "deepseek/deepseek-r1:free"),
            (4, "groq", "llama-3.3-70b-versatile"),
            (5, "openai", "gpt-4o-mini"),
        ]
        for idx, prov, model in default_ai:
            conn.execute(
                "INSERT OR IGNORE INTO ai_slots (slot_index, provider, model, updated_at) VALUES (?, ?, ?, ?)",
                (idx, prov, model, now),
            )
        conn.commit()
    sync_env_defaults()


def sync_env_defaults() -> None:
    """Sync OS environment variables into encrypted DB on boot without overwriting user edits."""
    env_pw = os.environ.get("APP_ADMIN_PASSWORD", "").strip()
    if env_pw:
        salt = "arewavault-env-v1"
        set_kv("admin_auth", json.dumps({"salt": salt, "hash": _sha256_salted(env_pw, salt), "source": "env"}))

    env_tg_token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if env_tg_token and not get_kv("telegram_bot_token"):
        set_kv("telegram_bot_token", env_tg_token)

    env_tg_chat = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if env_tg_chat and not get_kv("telegram_chat_id"):
        set_kv("telegram_chat_id", env_tg_chat)


def set_kv(key: str, value: str) -> None:
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO kv_store (key, value_enc, updated_at) VALUES (?, ?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value_enc=excluded.value_enc, updated_at=excluded.updated_at",
            (key, encrypt_value(value), int(time.time())),
        )
        conn.commit()


def get_kv(key: str, default: str = "") -> str:
    with get_conn() as conn:
        row = conn.execute("SELECT value_enc FROM kv_store WHERE key=?", (key,)).fetchone()
    if not row:
        return default
    return decrypt_value(row["value_enc"]) or default


def is_admin_configured() -> bool:
    if os.environ.get("APP_ADMIN_PASSWORD", "").strip():
        return True
    raw = get_kv("admin_auth")
    return bool(raw)


def claim_admin_password(password: str) -> tuple[bool, str]:
    if is_admin_configured():
        return False, "Admin password already configured."
    if len(password) < 8:
        return False, "Password must be at least 8 characters."
    salt = secrets.token_hex(16)
    payload = json.dumps({"salt": salt, "hash": _sha256_salted(password, salt), "source": "claimed"})
    set_kv("admin_auth", payload)
    return True, "ok"


def verify_admin_password(password: str) -> bool:
    env_pw = os.environ.get("APP_ADMIN_PASSWORD", "").strip()
    if env_pw:
        return hmac.compare_digest(
            _sha256_salted(password, "arewavault-env-v1"),
            _sha256_salted(env_pw, "arewavault-env-v1"),
        )
    raw = get_kv("admin_auth")
    if not raw:
        return False
    data = json.loads(raw)
    candidate = _sha256_salted(password, data["salt"])
    return hmac.compare_digest(candidate, data["hash"])


def create_session(ttl_seconds: int = 43200) -> str:
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = int(time.time())
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)",
            (token_hash, now, now + ttl_seconds),
        )
        conn.commit()
    return token


def validate_session(token: str) -> bool:
    if not token:
        return False
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = int(time.time())
    with get_conn() as conn:
        row = conn.execute("SELECT expires_at FROM sessions WHERE token_hash=?", (token_hash,)).fetchone()
        if not row:
            return False
        if row["expires_at"] <= now:
            conn.execute("DELETE FROM sessions WHERE token_hash=?", (token_hash,))
            conn.commit()
            return False
    return True


def upsert_account_slot(module_id: str, slot_index: int, payload: dict[str, Any]) -> None:
    now = int(time.time())
    with get_conn() as conn:
        existing = conn.execute(
            "SELECT password_enc, imap_password_enc FROM account_slots WHERE module_id=? AND slot_index=?",
            (module_id, slot_index),
        ).fetchone()
        pw_enc = encrypt_value(payload["password"]) if payload.get("password") else (existing["password_enc"] if existing else "")
        imap_enc = (
            encrypt_value(payload["imap_password"])
            if payload.get("imap_password")
            else (existing["imap_password_enc"] if existing else "")
        )
        status = payload.get("status") or ("connected" if payload.get("identifier") and pw_enc else "not_registered")
        conn.execute(
            """
            INSERT INTO account_slots
              (module_id, slot_index, platform_id, identifier, password_enc, imap_password_enc,
               affiliate_network, affiliate_url, account_label, status, note, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(module_id, slot_index) DO UPDATE SET
              platform_id=excluded.platform_id,
              identifier=excluded.identifier,
              password_enc=excluded.password_enc,
              imap_password_enc=excluded.imap_password_enc,
              affiliate_network=excluded.affiliate_network,
              affiliate_url=excluded.affiliate_url,
              account_label=excluded.account_label,
              status=excluded.status,
              note=excluded.note,
              updated_at=excluded.updated_at
            """,
            (
                module_id,
                slot_index,
                payload.get("platform_id", ""),
                payload.get("identifier", ""),
                pw_enc,
                imap_enc,
                payload.get("affiliate_network", ""),
                payload.get("affiliate_url", ""),
                payload.get("account_label", ""),
                status,
                payload.get("note", ""),
                now,
            ),
        )
        conn.commit()


def get_account_slot_credentials(module_id: str, slot_index: int) -> dict[str, str]:
    """Server-only helper returning decrypted credentials for a specific slot."""
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM account_slots WHERE module_id=? AND slot_index=?",
            (module_id, slot_index),
        ).fetchone()
    if not row:
        return {}
    return {
        "platform_id": row["platform_id"],
        "identifier": row["identifier"],
        "password": decrypt_value(row["password_enc"]),
        "imap_password": decrypt_value(row["imap_password_enc"]),
        "status": row["status"],
    }


def add_ledger_entry(module_id: str, platform: str, summary_en: str, summary_ha: str, amount_usd: float = 0.0, status: str = "completed") -> None:
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO ledger (module_id, platform, summary_en, summary_ha, amount_usd, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (module_id, platform, summary_en, summary_ha, float(amount_usd), status, int(time.time())),
        )
        conn.commit()


def list_ledger(limit: int = 200) -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM ledger ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
    return [dict(r) for r in rows]


def log_diagnostic(module_id: str, target: str, error_message: str) -> int:
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO diagnostics (module_id, target, error_message, created_at) VALUES (?, ?, ?, ?)",
            (module_id, target, error_message, int(time.time())),
        )
        conn.commit()
        return int(cur.lastrowid or 0)


def mark_diagnostic_fixed(diag_id: int, patch: str) -> None:
    with get_conn() as conn:
        conn.execute(
            "UPDATE diagnostics SET proposed_patch=?, status='auto_fixed' WHERE id=?",
            (patch, diag_id),
        )
        conn.commit()
