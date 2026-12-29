"""7-Module definitions, strict category-isolated platform directories, EVM wallet generator, CSV exporter, and Telegram reporter."""

from __future__ import annotations

import csv
import io
import random
import time
from datetime import datetime
from typing import Any

import requests
from eth_account import Account

from ai_pool import generate_with_failover
from database import encrypt_value, get_conn, get_kv, list_ledger, mark_diagnostic_fixed

Account.enable_unaudited_hdwallet_features()

PLATFORM_DIRECTORIES: dict[str, list[dict[str, str]]] = {
    "mod1": [
        {"id": "microworkers", "name": "Microworkers", "url": "https://www.microworkers.com"},
        {"id": "rapidworkers", "name": "RapidWorkers", "url": "https://rapidworkers.com"},
        {"id": "sproutgigs", "name": "SproutGigs", "url": "https://sproutgigs.com"},
        {"id": "clickworker", "name": "Clickworker", "url": "https://www.clickworker.com"},
        {"id": "toloka", "name": "Toloka", "url": "https://toloka.ai"},
        {"id": "picoworkers", "name": "Picoworkers", "url": "https://sproutgigs.com"},
        {"id": "timebucks", "name": "TimeBucks", "url": "https://timebucks.com"},
        {"id": "remotasks", "name": "Remotasks", "url": "https://www.remotasks.com"},
        {"id": "appen", "name": "Appen", "url": "https://appen.com/jobs"},
        {"id": "scaleai", "name": "Scale AI", "url": "https://outlier.ai"},
        {"id": "neevo", "name": "Neevo", "url": "https://www.neevo.ai"},
    ],
    "mod2": [
        {"id": "utest", "name": "uTest", "url": "https://www.utest.com"},
        {"id": "testbirds", "name": "Testbirds", "url": "https://www.testbirds.com"},
        {"id": "trymata", "name": "Trymata", "url": "https://trymata.com"},
        {"id": "usertesting", "name": "UserTesting", "url": "https://www.usertesting.com"},
        {"id": "userlytics", "name": "Userlytics", "url": "https://www.userlytics.com"},
        {"id": "testio", "name": "Test.io", "url": "https://test.io"},
        {"id": "enrollapp", "name": "EnrollApp", "url": "https://enrollapp.com"},
        {"id": "testingtime", "name": "TestingTime", "url": "https://www.testingtime.com"},
        {"id": "pingpong", "name": "PingPong", "url": "https://www.hellopingpong.com"},
        {"id": "ferpection", "name": "Ferpection", "url": "https://ferpection.com"},
    ],
    "mod3": [
        {"id": "freelancer", "name": "Freelancer.com", "url": "https://www.freelancer.com"},
        {"id": "peopleperhour", "name": "PeoplePerHour", "url": "https://www.peopleperhour.com"},
        {"id": "guru", "name": "Guru", "url": "https://www.guru.com"},
        {"id": "truelancer", "name": "Truelancer", "url": "https://www.truelancer.com"},
        {"id": "workana", "name": "Workana", "url": "https://www.workana.com"},
        {"id": "twine", "name": "Twine", "url": "https://www.twine.net"},
        {"id": "contra", "name": "Contra", "url": "https://contra.com"},
        {"id": "legiit", "name": "Legiit", "url": "https://legiit.com"},
        {"id": "seoclerks", "name": "SEOClerks", "url": "https://www.seoclerks.com"},
        {"id": "hubstaff", "name": "Hubstaff Talent", "url": "https://hubstafftalent.net"},
    ],
    "mod4": [
        {"id": "gmaps", "name": "Google Maps", "url": "https://maps.google.com"},
        {"id": "yellowpages", "name": "YellowPages", "url": "https://www.yellowpages.com"},
        {"id": "yelp", "name": "Yelp", "url": "https://www.yelp.com"},
        {"id": "opencorporates", "name": "OpenCorporates", "url": "https://opencorporates.com"},
        {"id": "foursquare", "name": "Foursquare", "url": "https://foursquare.com"},
        {"id": "bbb", "name": "BBB", "url": "https://www.bbb.org"},
        {"id": "manta", "name": "Manta", "url": "https://www.manta.com"},
        {"id": "hotfrog", "name": "Hotfrog", "url": "https://www.hotfrog.com"},
        {"id": "kompass", "name": "Kompass", "url": "https://www.kompass.com"},
        {"id": "crunchbase", "name": "Crunchbase", "url": "https://www.crunchbase.com"},
    ],
    "mod5": [
        {"id": "sepolia", "name": "Sepolia", "url": "https://sepolia.etherscan.io"},
        {"id": "holesky", "name": "Holesky", "url": "https://holesky.etherscan.io"},
        {"id": "monad", "name": "Monad", "url": "https://testnet.monadexplorer.com"},
        {"id": "berachain", "name": "Berachain", "url": "https://bartio.beratrail.io"},
        {"id": "taiko", "name": "Taiko", "url": "https://hekla.taikoscan.io"},
        {"id": "linea", "name": "Linea Sepolia", "url": "https://sepolia.lineascan.build"},
        {"id": "base", "name": "Base Sepolia", "url": "https://sepolia.basescan.org"},
        {"id": "arbitrum", "name": "Arbitrum Sepolia", "url": "https://sepolia.arbiscan.io"},
        {"id": "optimism", "name": "Optimism Sepolia", "url": "https://sepolia-optimism.etherscan.io"},
        {"id": "scroll", "name": "Scroll Sepolia", "url": "https://sepolia.scrollscan.com"},
    ],
    "mod6": [
        {"id": "medium", "name": "Medium", "url": "https://medium.com"},
        {"id": "quora", "name": "Quora", "url": "https://www.quora.com"},
        {"id": "vocal", "name": "Vocal.media", "url": "https://vocal.media"},
        {"id": "blogger", "name": "Blogger", "url": "https://www.blogger.com"},
        {"id": "hashnode", "name": "Hashnode", "url": "https://hashnode.com"},
        {"id": "devto", "name": "Dev.to", "url": "https://dev.to"},
        {"id": "substack", "name": "Substack", "url": "https://substack.com"},
        {"id": "wordpress", "name": "WordPress.com", "url": "https://wordpress.com"},
        {"id": "tumblr", "name": "Tumblr", "url": "https://www.tumblr.com"},
        {"id": "livejournal", "name": "LiveJournal", "url": "https://www.livejournal.com"},
    ],
}


def generate_evm_wallet(slot_index: int, network_id: str = "sepolia", label: str = "") -> dict[str, str]:
    """Create a real EVM wallet using eth-account and persist keys encrypted in SQLite."""
    acct, mnemonic = Account.create_with_mnemonic()
    now = int(time.time())
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO evm_wallets (slot_index, address, network_id, label, private_key_enc, mnemonic_enc, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(slot_index) DO UPDATE SET
              address=excluded.address,
              network_id=excluded.network_id,
              label=excluded.label,
              private_key_enc=excluded.private_key_enc,
              mnemonic_enc=excluded.mnemonic_enc,
              created_at=excluded.created_at
            """,
            (
                slot_index,
                acct.address,
                network_id,
                label or f"Wallet {slot_index}",
                encrypt_value(acct.key.hex()),
                encrypt_value(mnemonic),
                now,
            ),
        )
        conn.commit()
    return {"slot_index": str(slot_index), "address": acct.address, "network_id": network_id}


def _csv_safe(val: Any) -> str:
    s = str(val or "")
    return f"'{s}" if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


def export_leads_csv() -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Company Name", "Niche", "City", "Source", "Email", "Phone", "Website"])
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM leads ORDER BY created_at DESC").fetchall()
    for row in rows:
        writer.writerow([
            _csv_safe(row["company_name"]),
            _csv_safe(row["niche"]),
            _csv_safe(row["city"]),
            _csv_safe(row["source_platform"]),
            _csv_safe(row["contact_email"]),
            _csv_safe(row["phone"]),
            _csv_safe(row["website"]),
        ])
    return buf.getvalue()


def is_in_circadian_sleep(sleep_start_hour: int = 23, sleep_duration_hours: int = 8) -> bool:
    hour = datetime.now().hour
    end_hour = (sleep_start_hour + sleep_duration_hours) % 24
    if sleep_start_hour < end_hour:
        return sleep_start_hour <= hour < end_hour
    return hour >= sleep_start_hour or hour < end_hour


def random_task_delay(min_sec: int = 55, max_sec: int = 140) -> int:
    return random.randint(min_sec, max(min_sec, max_sec))


def send_telegram_summary() -> tuple[bool, str]:
    token = get_kv("telegram_bot_token")
    chat_id = get_kv("telegram_chat_id")
    if not token or not chat_id:
        return False, "Missing Telegram Bot Token or Chat ID."

    entries = list_ledger(200)
    total_usd = sum(float(e.get("amount_usd") or 0) for e in entries)
    text = (
        "ArewaVault Daily Summary / Rahoton Yau\n"
        f"Earnings / Kudin Shiga: ${total_usd:.2f}\n"
        f"Tasks Logged / Ayyukan da Aka Rubuta: {len(entries)}\n"
        f"Sleep Window / Lokacin Barci: 7–9h Circadian Guard Active"
    )
    r = requests.post(
        f"https://api.telegram.org/bot{token}/sendMessage",
        json={"chat_id": chat_id, "text": text},
        timeout=12,
    )
    if r.ok and r.json().get("ok"):
        return True, "Sent successfully / An aika rahoton Telegram."
    return False, r.text[:200]


def diagnose_and_patch_selector(diag_id: int, module_id: str, target: str, error_message: str) -> str:
    prompt = (
        f"Module {module_id} failed on '{target}' with error: {error_message}. "
        "Provide a concise resilient Playwright role/CSS fallback selector."
    )
    try:
        patch, used = generate_with_failover(prompt)
        result = f"[{used}] {patch[:400]}"
    except Exception:
        result = "Fallback: page.get_by_role('textbox').or_(page.locator('input[type=\"email\"], input[autocomplete=\"username\"]')).first"
    mark_diagnostic_fixed(diag_id, result)
    return result
