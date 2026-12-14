import sys
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.models.rates import RateItem, RatesResponse  # noqa: E402
from app.services import telegram_service  # noqa: E402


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


class TestTelegramService(unittest.IsolatedAsyncioTestCase):
    def test_secrets_match_fails_closed(self):
        self.assertFalse(telegram_service.secrets_match(None, "abc"))
        self.assertFalse(telegram_service.secrets_match("abc", None))
        self.assertFalse(telegram_service.secrets_match("", ""))
        self.assertFalse(telegram_service.secrets_match("wrong", "secret"))
        self.assertTrue(telegram_service.secrets_match("secret", "secret"))

    def test_format_and_parse_numbers(self):
        self.assertEqual(telegram_service.format_number(1234.56), "1.234,56")
        self.assertEqual(telegram_service.parse_amount("20"), 20.0)
        self.assertEqual(telegram_service.parse_amount("1.234,56"), 1234.56)
        self.assertEqual(telegram_service.parse_amount("12.5"), 12.5)
        self.assertIsNone(telegram_service.parse_amount("0"))
        self.assertIsNone(telegram_service.parse_amount("-5"))
        self.assertIsNone(telegram_service.parse_amount("abc"))

    async def test_build_reply_commands(self):
        self.assertIsNone(await telegram_service.build_reply("hola mundo"))

        start_reply = await telegram_service.build_reply("/start")
        self.assertIn("/bcv", start_reply)

        sample = _sample_rates()
        with patch.object(telegram_service.rate_service, "get_all_rates", new=AsyncMock(return_value=sample)):
            bcv_reply = await telegram_service.build_reply("/bcv")
            self.assertIn("939,32", bcv_reply)
            self.assertIn("1.014,04", bcv_reply)

            usdt_reply = await telegram_service.build_reply("/usdt")
            self.assertIn("1.088,83", usdt_reply)
            self.assertIn("Brecha vs BCV", usdt_reply)

            conv_reply = await telegram_service.build_reply("/convertir 10")
            self.assertIn("9.393,20", conv_reply)

            usage_reply = await telegram_service.build_reply("/convertir")
            self.assertEqual(usage_reply, "Uso: /convertir 20")

            unknown_reply = await telegram_service.build_reply("/desconocido")
            self.assertIn("No conozco ese comando", unknown_reply)


if __name__ == "__main__":
    unittest.main()
