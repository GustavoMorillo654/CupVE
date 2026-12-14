import os
import sys
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402
from app.models.rates import RateItem, RatesResponse  # noqa: E402
from app.routers import rates as rates_router  # noqa: E402
from app.routers import telegram as telegram_router  # noqa: E402


def _sample_rates() -> RatesResponse:
    return RatesResponse(
        bcv_usd=RateItem(
            name="Dólar BCV",
            currency="USD",
            symbol="$",
            rate=939.32,
            source="BCV",
            last_updated="2026-12-11T17:00:00+00:00",
        ),
        bcv_eur=RateItem(
            name="Euro BCV",
            currency="EUR",
            symbol="€",
            rate=1014.04,
            source="BCV",
            last_updated="2026-12-11T17:00:00+00:00",
        ),
        binance_usdt=RateItem(
            name="Binance USDT",
            currency="USDT",
            symbol="₮",
            rate=1088.83,
            buy=1086.49,
            sell=1091.17,
            source="Binance P2P",
            last_updated="2026-12-14T12:00:00+00:00",
        ),
        cucuta_cop=RateItem(
            name="Peso Cúcuta",
            currency="COP",
            symbol="COP",
            rate=0.3115,
            buy=3.21,
            sell=3300.0,
            source="Mercado Cúcuta",
            last_updated="2026-12-14T12:00:00+00:00",
        ),
        cached_at="2026-12-14T12:00:00+00:00",
        cache_ttl_seconds=300,
    )


class TestApiRoutes(unittest.TestCase):
    def setUp(self):
        # Test without invoking lifespan startup network calls
        self.client = TestClient(app)

    def test_health_and_root_endpoints(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")

        root = self.client.get("/")
        self.assertEqual(root.status_code, 200)
        self.assertIn("rates", root.json()["endpoints"])

    def test_get_rates_returns_camel_case_and_cache_control(self):
        sample = _sample_rates()
        with patch.object(rates_router.rate_service, "get_all_rates", new=AsyncMock(return_value=sample)):
            res = self.client.get("/api/rates")
        self.assertEqual(res.status_code, 200)
        self.assertIn("s-maxage=60", res.headers.get("cache-control", ""))
        body = res.json()
        self.assertEqual(body["bcvUsd"]["rate"], 939.32)
        self.assertEqual(body["cucutaCop"]["sell"], 3300.0)

    def test_convert_endpoint_validates_payload(self):
        sample = _sample_rates()
        with patch.object(rates_router.rate_service, "get_all_rates", new=AsyncMock(return_value=sample)):
            res = self.client.post(
                "/api/convert",
                json={"amount": 10, "fromCurrency": "USD", "toCurrency": "VES", "rateType": "bcv_usd"},
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["convertedAmount"], 9393.2)

        invalid = self.client.post(
            "/api/convert",
            json={"amount": 0, "fromCurrency": "USD", "toCurrency": "VES", "rateType": "bcv_usd"},
        )
        self.assertEqual(invalid.status_code, 422)

    def test_telegram_webhook_and_daily_auth(self):
        with patch.dict(
            os.environ,
            {
                "TELEGRAM_WEBHOOK_SECRET": "hook-secret",
                "TELEGRAM_CHAT_ID": "12345",
                "CRON_SECRET": "cron-secret",
            },
        ):
            forbidden = self.client.post("/api/telegram/webhook", json={"message": {"text": "/bcv", "chat": {"id": 12345}}})
            self.assertEqual(forbidden.status_code, 403)

            with (
                patch.object(telegram_router.telegram_service, "build_reply", new=AsyncMock(return_value="ok")) as mock_reply,
                patch.object(telegram_router.telegram_service, "send_message", new=AsyncMock()) as mock_send,
            ):
                ok = self.client.post(
                    "/api/telegram/webhook",
                    headers={"x-telegram-bot-api-secret-token": "hook-secret"},
                    json={"message": {"text": "/bcv", "chat": {"id": 12345}}},
                )
                self.assertEqual(ok.status_code, 200)
                mock_reply.assert_awaited_once_with("/bcv")
                mock_send.assert_awaited_once_with("12345", "ok")

            unauth = self.client.get("/api/telegram/daily")
            self.assertEqual(unauth.status_code, 401)

            with patch.object(telegram_router.telegram_service, "send_daily_bcv_rate", new=AsyncMock()) as mock_daily:
                auth_ok = self.client.get("/api/telegram/daily", headers={"Authorization": "Bearer cron-secret"})
                self.assertEqual(auth_ok.status_code, 200)
                mock_daily.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
