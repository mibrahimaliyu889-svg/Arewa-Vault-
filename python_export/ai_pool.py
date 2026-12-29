"""5-slot Multi-Provider AI Pool (Gemini, OpenRouter, Groq, OpenAI) with live discovery & failover."""

from __future__ import annotations

import os
from typing import Any

import requests

from database import decrypt_value, get_conn

DEFAULT_MODELS: dict[str, list[str]] = {
    "gemini": ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"],
    "openrouter": [
        "meta-llama/llama-3.3-70b-instruct:free",
        "deepseek/deepseek-r1:free",
        "qwen/qwen-2.5-72b-instruct:free",
        "google/gemma-3-27b-it:free",
    ],
    "groq": [
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "mixtral-8x7b-32768",
        "gemma2-9b-it",
    ],
    "openai": ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4.1-nano"],
}


def discover_models(provider: str, api_key: str = "") -> list[str]:
    """Query live free/compatible models for the selected provider with safe fallback."""
    fallback = DEFAULT_MODELS.get(provider, [])
    key = (api_key or "").strip()
    if not key:
        return fallback

    try:
        if provider == "gemini":
            r = requests.get(
                "https://generativelanguage.googleapis.com/v1beta/models",
                params={"key": key},
                timeout=8,
            )
            r.raise_for_status()
            models = [
                m["name"].replace("models/", "")
                for m in r.json().get("models", [])
                if "gemini" in m.get("name", "").lower() and "embedding" not in m.get("name", "").lower()
            ]
            return models[:20] or fallback

        urls = {
            "openrouter": "https://openrouter.ai/api/v1/models",
            "groq": "https://api.groq.com/openai/v1/models",
            "openai": "https://api.openai.com/v1/models",
        }
        url = urls.get(provider)
        if not url:
            return fallback

        r = requests.get(url, headers={"Authorization": f"Bearer {key}"}, timeout=8)
        r.raise_for_status()
        items = r.json().get("data", [])
        if provider == "openrouter":
            free_ids = [
                item["id"]
                for item in items
                if item.get("id", "").endswith(":free") or str(item.get("pricing", {}).get("prompt")) == "0"
            ]
            return free_ids[:30] or fallback
        return [item["id"] for item in items if item.get("id")][:30] or fallback
    except Exception:
        return fallback


def _call_single_provider(provider: str, model: str, api_key: str, prompt: str, system_prompt: str = "") -> str:
    if provider == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        body: dict[str, Any] = {
            "contents": [{"parts": [{"text": prompt}]}],
        }
        if system_prompt:
            body["systemInstruction"] = {"parts": [{"text": system_prompt}]}
        r = requests.post(url, params={"key": api_key}, json=body, timeout=30)
        r.raise_for_status()
        data = r.json()
        return data["candidates"][0]["content"]["parts"][0]["text"].strip()

    endpoints = {
        "openrouter": "https://openrouter.ai/api/v1/chat/completions",
        "groq": "https://api.groq.com/openai/v1/chat/completions",
        "openai": "https://api.openai.com/v1/chat/completions",
    }
    url = endpoints[provider]
    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})

    r = requests.post(
        url,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        json={"model": model, "messages": messages},
        timeout=30,
    )
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"].strip()


def generate_with_failover(prompt: str, system_prompt: str = "") -> tuple[str, str]:
    """Rotate across all 5 configured AI slots and OS env GEMINI_API_KEY on errors/rate limits."""
    errors: list[str] = []
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM ai_slots WHERE enabled=1 ORDER BY slot_index ASC").fetchall()

    for row in rows:
        key = decrypt_value(row["api_key_enc"])
        if not key:
            continue
        provider = row["provider"]
        model = row["model"]
        try:
            text = _call_single_provider(provider, model, key, prompt, system_prompt)
            return text, f"{provider} ({model})"
        except Exception as exc:
            errors.append(f"Slot {row['slot_index']} {provider}: {exc}")
            with get_conn() as conn:
                conn.execute(
                    "UPDATE ai_slots SET last_error=? WHERE slot_index=?",
                    (str(exc)[:180], row["slot_index"]),
                )
                conn.commit()

    env_gemini = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_gemini:
        try:
            text = _call_single_provider("gemini", "gemini-2.5-flash", env_gemini, prompt, system_prompt)
            return text, "gemini (env)"
        except Exception as exc:
            errors.append(f"env gemini: {exc}")

    raise RuntimeError("No AI provider succeeded. " + " | ".join(errors))
