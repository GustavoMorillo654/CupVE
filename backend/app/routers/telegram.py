import logging
from typing import Any, Dict, Optional

from fastapi import APIRouter, Header, HTTPException, status

from app.services import telegram_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/telegram", tags=["Telegram Bot"])


@router.post("/webhook")
async def telegram_webhook(
    update: Dict[str, Any],
    x_telegram_bot_api_secret_token: Optional[str] = Header(None),
):
    """
    Receive Telegram updates and answer bot commands in the owner's chat.
    """
    expected_secret = telegram_service.get_setting("TELEGRAM_WEBHOOK_SECRET")
    if not telegram_service.secrets_match(x_telegram_bot_api_secret_token, expected_secret):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid webhook secret")

    message = update.get("message") or {}
    text = message.get("text")
    chat_id = str((message.get("chat") or {}).get("id") or "")
    if not isinstance(text, str) or not chat_id:
        return {"ok": True}

    owner_chat_id = telegram_service.get_setting("TELEGRAM_CHAT_ID")
    try:
        if not owner_chat_id:
            # Setup aid: tell the owner which chat ID to configure.
            await telegram_service.send_message(
                chat_id, f"Tu chat ID es {chat_id}. Configúralo como TELEGRAM_CHAT_ID."
            )
        elif chat_id == owner_chat_id:
            reply = await telegram_service.build_reply(text)
            if reply:
                await telegram_service.send_message(chat_id, reply)
    except Exception as exc:
        # Always acknowledge so Telegram does not retry the same update.
        logger.error("Failed to answer Telegram update: %s", exc)
    return {"ok": True}


@router.get("/daily")
async def telegram_daily(authorization: Optional[str] = Header(None)):
    """
    Send the BCV rate of the day to the owner's chat. Called by Vercel Cron,
    which sends CRON_SECRET as a bearer token.
    """
    cron_secret = telegram_service.get_setting("CRON_SECRET")
    expected = f"Bearer {cron_secret}" if cron_secret else None
    if not telegram_service.secrets_match(authorization, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")

    try:
        await telegram_service.send_daily_bcv_rate()
    except Exception as exc:
        logger.exception("Failed to send daily BCV rate: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to send the daily BCV rate",
        )
    return {"ok": True}
