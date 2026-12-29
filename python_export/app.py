"""ArewaVault Cloud Entrypoint — FastAPI + Gradio Bilingual (English + Hausa) Suite."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import gradio as gr
import uvicorn
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ai_pool import discover_models
from database import (
    KEY_SOURCE,
    claim_admin_password,
    create_session,
    get_conn,
    init_db,
    is_admin_configured,
    list_ledger,
    set_kv,
    validate_session,
    verify_admin_password,
)
from engines import PLATFORM_DIRECTORIES, export_leads_csv, generate_evm_wallet, send_telegram_summary


def ensure_chromium_installed() -> None:
    """Ensure Playwright Chromium browser binaries are present at startup."""
    if os.environ.get("SKIP_PLAYWRIGHT_INSTALL") == "1":
        return
    try:
        cache_dir = Path.home() / ".cache" / "ms-playwright"
        if not cache_dir.exists() or not any(cache_dir.iterdir()):
            subprocess.run(["playwright", "install", "chromium"], check=False)
    except Exception:
        pass


init_db()
ensure_chromium_installed()

api = FastAPI(title="ArewaVault API", docs_url=None, redoc_url=None)
api.add_middleware(
    CORSMiddleware,
    allow_origins=[],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


class LoginPayload(BaseModel):
    password: str


class SetupPayload(BaseModel):
    password: str
    confirm: str


class WalletPayload(BaseModel):
    slot_index: int
    network_id: str = "sepolia"
    label: str = ""


class TelegramPayload(BaseModel):
    bot_token: str = ""
    chat_id: str = ""


def _require_token(authorization: str | None) -> None:
    token = authorization[7:].strip() if authorization and authorization.startswith("Bearer ") else ""
    if not validate_session(token):
        raise HTTPException(status_code=401, detail="Authentication required / Ana bukatar shiga.")


@api.get("/api/auth/status")
def auth_status():
    return {
        "configured": is_admin_configured(),
        "encryption_source": KEY_SOURCE,
    }


@api.post("/api/auth/setup")
def auth_setup(body: SetupPayload):
    if body.password != body.confirm:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    ok, msg = claim_admin_password(body.password)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"ok": True, "token": create_session()}


@api.post("/api/auth/login")
def auth_login(body: LoginPayload):
    if not verify_admin_password(body.password):
        raise HTTPException(status_code=401, detail="Invalid password / Kalmar sirri ba daidai ba ce.")
    return {"ok": True, "token": create_session()}


@api.get("/api/platforms/{module_id}")
def get_platforms(module_id: str, authorization: str | None = Header(default=None)):
    _require_token(authorization)
    if module_id not in PLATFORM_DIRECTORIES:
        raise HTTPException(status_code=404, detail="Module not found.")
    return {"platforms": PLATFORM_DIRECTORIES[module_id]}


@api.post("/api/wallets/generate")
def api_generate_wallet(body: WalletPayload, authorization: str | None = Header(default=None)):
    _require_token(authorization)
    return generate_evm_wallet(body.slot_index, body.network_id, body.label)


@api.get("/api/models/{provider}")
def api_models(provider: str, authorization: str | None = Header(default=None)):
    _require_token(authorization)
    return {"models": discover_models(provider)}


@api.get("/api/ledger")
def api_ledger(authorization: str | None = Header(default=None)):
    _require_token(authorization)
    return {"ledger": list_ledger()}


@api.get("/api/leads/csv")
def api_leads_csv(authorization: str | None = Header(default=None)):
    _require_token(authorization)
    return {"csv": export_leads_csv()}


@api.post("/api/telegram/send")
def api_telegram_send(body: TelegramPayload, authorization: str | None = Header(default=None)):
    _require_token(authorization)
    if body.bot_token:
        set_kv("telegram_bot_token", body.bot_token)
    if body.chat_id:
        set_kv("telegram_chat_id", body.chat_id)
    ok, msg = send_telegram_summary()
    if not ok:
        raise HTTPException(status_code=502, detail=msg)
    return {"ok": True, "message": msg}


def build_gradio_ui() -> gr.Blocks:
    with gr.Blocks(title="ArewaVault") as demo:
        gr.Markdown(
            "# ArewaVault\n"
            "**Multi-Engine Automation & Account Control Suite / Tsarin Ayyuka Masu Zaman Kansu**\n\n"
            "Enter your admin password to unlock / Shigar da kalmar sirri don budewa."
        )
        pw_input = gr.Textbox(label="Admin Password / Kalmar Sirri", type="password")
        status_out = gr.Textbox(label="Status / Matsayi", interactive=False)
        unlock_btn = gr.Button("Unlock / Bude", variant="primary")
        panel = gr.Column(visible=False)

        with panel:
            gr.Markdown("### 7-Engine Cloud Control / Kula da Injina 7")
            with gr.Tabs():
                with gr.Tab("Overview / Taƙaitawa"):
                    ledger_btn = gr.Button("Refresh Ledger / Sabunta Littafin Lissafi")
                    ledger_out = gr.JSON(label="Master Ledger / Babban Littafin Lissafi")
                    ledger_btn.click(lambda: list_ledger(50), outputs=[ledger_out])
                with gr.Tab("EVM Wallet / Walat"):
                    slot_in = gr.Number(value=1, minimum=1, maximum=8, precision=0, label="Slot (1-8) / Ramin Walat")
                    net_in = gr.Dropdown(
                        choices=[p["id"] for p in PLATFORM_DIRECTORIES["mod5"]],
                        value="sepolia",
                        label="Testnet Network / Cibiyar Gwaji",
                    )
                    gen_btn = gr.Button("Generate New EVM Wallet / Kirkiri Sabon Walat")
                    wallet_out = gr.JSON(label="Generated Wallet / Sabon Walat")
                    gen_btn.click(lambda s, n: generate_evm_wallet(int(s), n), inputs=[slot_in, net_in], outputs=[wallet_out])
                with gr.Tab("Telegram Report / Rahoton Telegram"):
                    tg_btn = gr.Button("Send Summary / Aika Rahoto")
                    tg_out = gr.Textbox(label="Result / Sakamako", interactive=False)
                    tg_btn.click(lambda: send_telegram_summary()[1], outputs=[tg_out])

        def _unlock(pw: str):
            if not is_admin_configured():
                ok, msg = claim_admin_password(pw)
                return ("First-run password saved & unlocked / An adana kalmar sirri.", gr.update(visible=ok))
            if verify_admin_password(pw):
                return ("Unlocked / An bude cikin nasara.", gr.update(visible=True))
            return ("Invalid password / Kalmar sirri ba daidai ba ce.", gr.update(visible=False))

        unlock_btn.click(_unlock, inputs=[pw_input], outputs=[status_out, panel])

    return demo


gradio_app = build_gradio_ui()
app = gr.mount_gradio_app(api, gradio_app, path="/", footer_links=[])


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "7860"))
    uvicorn.run(app, host="0.0.0.0", port=port)
