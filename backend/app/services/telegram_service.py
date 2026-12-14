from datetime import datetime, timedelta, timezone
import hmac
import logging
import os
import re
from typing import Optional

import httpx

from app.models.rates import RateItem, RatesResponse
from app.services.rate_service import rate_service

logger = logging.getLogger(__name__)

TELEGRAM_API_BASE_URL = "https://api.telegram.org"
CARACAS_TZ = timezone(timedelta(hours=-4))

HELP_TEXT = (
    "Comandos disponibles:\n"
    "/bcv - Dólar oficial BCV\n"
    "/euro - Euro oficial BCV\n"
    "/usdt - Binance USDT\n"
    "/tasas - Todas las tasas\n"
    "/convertir 20 - Convierte dólares a bolívares a tasa BCV"
)


def get_setting(name: str) -> Optional[str]:
    return (os.environ.get(name) or "").strip() or None


def secrets_match(provided: Optional[str], expected: Optional[str]) -> bool:
    """Fail closed: an unset secret never matches."""
    if not provided or not expected:
        return False
    return hmac.compare_digest(provided.encode(), expected.encode())


def format_number(value: float, decimals: int = 2) -> str:
    """Format a number the Venezuelan way (1.234,56)."""
    formatted = f"{value:,.{decimals}f}"
    return formatted.replace(",", "_").replace(".", ",").replace("_", ".")


def parse_amount(raw_amount: str) -> Optional[float]:
    """Parse a positive amount written the Venezuelan way (1.234,56) or with a decimal point."""
    text = raw_amount.strip()
    if "," in text or re.fullmatch(r"\d{1,3}(\.\d{3})+", text):
        text = text.replace(".", "").replace(",", ".")
    if not re.fullmatch(r"\d+(\.\d+)?", text):
        return None
    amount = float(text)
    return amount if 0 < amount < float("inf") else None


def format_date(iso_date: str) -> str:
    try:
        parsed = datetime.fromisoformat(iso_date.replace("Z", "+00:00"))
    except ValueError:
        return iso_date
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(CARACAS_TZ).strftime("%d/%m/%Y")


def format_bcv_line(item: RateItem) -> str:
    return f"{item.name}: Bs. {format_number(item.rate)}"


def format_bcv_message(rates: RatesResponse) -> str:
    return (
        f"Tasa BCV (actualizada el {format_date(rates.bcv_usd.last_updated)})\n\n"
        f"{format_bcv_line(rates.bcv_usd)}\n"
        f"{format_bcv_line(rates.bcv_eur)}"
    )


def format_usdt_message(rates: RatesResponse) -> str:
    usdt = rates.binance_usdt
    lines = [f"Binance USDT (promedio): Bs. {format_number(usdt.rate)}"]
    if usdt.buy:
        lines.append(f"Compra: Bs. {format_number(usdt.buy)}")
    if usdt.sell:
        lines.append(f"Venta: Bs. {format_number(usdt.sell)}")
    if rates.bcv_usd.rate > 0:
        spread = (usdt.rate - rates.bcv_usd.rate) / rates.bcv_usd.rate * 100
        lines.append(f"Brecha vs BCV: {format_number(spread, 1)}%")
    return "\n".join(lines)


def format_conversion_message(rates: RatesResponse, raw_amount: str) -> str:
    amount = parse_amount(raw_amount)
    if amount is None:
        return "Uso: /convertir 20"
    total = amount * rates.bcv_usd.rate
    return (
        f"$ {format_number(amount)} = Bs. {format_number(total)}\n"
        f"Tasa BCV: Bs. {format_number(rates.bcv_usd.rate)}"
    )


async def build_reply(text: str) -> Optional[str]:
    """Return the reply for a bot command, or None when the text is not a command."""
    parts = text.strip().split()
    if not parts or not parts[0].startswith("/"):
        return None
    command = parts[0].split("@")[0].lower()

    if command in ("/start", "/help", "/ayuda"):
        return HELP_TEXT
    if command not in ("/bcv", "/dolar", "/euro", "/usdt", "/tasas", "/convertir"):
        return f"No conozco ese comando.\n\n{HELP_TEXT}"

    try:
        rates = await rate_service.get_all_rates()
    except Exception as exc:
        logger.error("Could not load rates for Telegram reply: %s", exc)
        return "No pude obtener las tasas en este momento. Intenta de nuevo en unos minutos."

    if command in ("/bcv", "/dolar"):
        return format_bcv_message(rates)
    if command == "/euro":
        return f"{format_bcv_line(rates.bcv_eur)}\nFecha: {format_date(rates.bcv_eur.last_updated)}"
    if command == "/usdt":
        return format_usdt_message(rates)
    if command == "/tasas":
        return f"{format_bcv_message(rates)}\n\n{format_usdt_message(rates)}"
    return format_conversion_message(rates, parts[1] if len(parts) > 1 else "")


async def send_message(chat_id: str, text: str) -> None:
    token = get_setting("TELEGRAM_BOT_TOKEN")
    if not token:
        raise RuntimeError("TELEGRAM_BOT_TOKEN is not configured")
    # The request URL holds the bot token, so errors never carry the URL.
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                f"{TELEGRAM_API_BASE_URL}/bot{token}/sendMessage",
                json={"chat_id": chat_id, "text": text},
            )
    except httpx.HTTPError as exc:
        raise RuntimeError(f"Telegram sendMessage failed: {type(exc).__name__}") from None
    if response.status_code != 200:
        raise RuntimeError(f"Telegram sendMessage failed with status {response.status_code}")


async def send_daily_bcv_rate() -> None:
    chat_id = get_setting("TELEGRAM_CHAT_ID")
    if not chat_id:
        raise RuntimeError("TELEGRAM_CHAT_ID is not configured")
    rates = await rate_service.get_all_rates(force_refresh=True)
    await send_message(chat_id, format_bcv_message(rates))
