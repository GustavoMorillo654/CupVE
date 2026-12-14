import sys
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.models.rates import RateItem, RatesResponse  # noqa: E402
from app.services.rate_service import RateService  # noqa: E402


def _mock_http_response(status_code: int, payload: object) -> MagicMock:
    res = MagicMock()
    res.status_code = status_code
    res.json.return_value = payload
    res.raise_for_status = MagicMock()
    if status_code >= 400:
        res.raise_for_status.side_effect = RuntimeError(f"HTTP {status_code}")
    return res


def _sample_rates() -> RatesResponse:
    return RatesResponse(
        bcv_usd=RateItem(
            name="Dólar BCV",
            currency="USD",
            symbol="$",
            rate=900.0,
            source="BCV",
            last_updated="2026-12-14T00:00:00+00:00",
        ),
        bcv_eur=RateItem(
            name="Euro BCV",
            currency="EUR",
            symbol="€",
            rate=1000.0,
            source="BCV",
            last_updated="2026-12-14T00:00:00+00:00",
        ),
        binance_usdt=RateItem(
            name="Binance USDT",
            currency="USDT",
            symbol="₮",
            rate=1050.0,
            buy=1045.0,
            sell=1055.0,
            source="Binance P2P",
            last_updated="2026-12-14T00:00:00+00:00",
        ),
        cucuta_cop=RateItem(
            name="Peso Cúcuta",
            currency="COP",
            symbol="COP",
            rate=0.3182,
            buy=3.14,
            sell=3300.0,
            source="Mercado Cúcuta (Frontera)",
            last_updated="2026-12-14T00:00:00+00:00",
        ),
        cached_at="2026-12-14T00:00:00+00:00",
        cache_ttl_seconds=300,
    )


class TestRateService(unittest.IsolatedAsyncioTestCase):
    async def test_cucuta_cop_rounds_to_nearest_hundred_from_binance(self):
        service = RateService()
        client = MagicMock()
        client.post = AsyncMock(
            return_value=_mock_http_response(
                200,
                {"data": [{"adv": {"price": "3260"}}, {"adv": {"price": "3270"}}, {"adv": {"price": "3280"}}]},
            )
        )
        client.get = AsyncMock()

        item = await service._fetch_cucuta_cop_rates(client, ves_per_usd=1050.0)
        self.assertFalse(item.is_fallback)
        self.assertEqual(item.sell, 3300.0)
        self.assertEqual(item.rate, round(1050.0 / 3300.0, 4))
        self.assertEqual(item.buy, round(3300.0 / 1050.0, 2))
        client.get.assert_not_called()

    async def test_cucuta_cop_falls_back_to_trm_when_binance_returns_empty(self):
        service = RateService()
        client = MagicMock()
        client.post = AsyncMock(return_value=_mock_http_response(200, {"data": []}))
        client.get = AsyncMock(return_value=_mock_http_response(200, [{"valor": "3140.5"}]))

        item = await service._fetch_cucuta_cop_rates(client, ves_per_usd=1000.0)
        self.assertFalse(item.is_fallback)
        self.assertEqual(item.sell, 3100.0)
        client.get.assert_awaited_once()

    async def test_cucuta_cop_uses_static_reference_when_both_sources_fail(self):
        service = RateService()
        client = MagicMock()
        client.post = AsyncMock(side_effect=RuntimeError("network down"))
        client.get = AsyncMock(side_effect=RuntimeError("trm down"))

        item = await service._fetch_cucuta_cop_rates(client, ves_per_usd=990.0)
        self.assertTrue(item.is_fallback)
        self.assertEqual(item.sell, 3200.0)

    async def test_get_all_rates_uses_cache_and_force_refresh_bypasses(self):
        service = RateService()
        sample = _sample_rates()

        with (
            patch.object(service, "_fetch_bcv_rate", new=AsyncMock(side_effect=[sample.bcv_usd, sample.bcv_eur, sample.bcv_usd, sample.bcv_eur])) as mock_bcv,
            patch.object(service, "_fetch_binance_p2p_rates", new=AsyncMock(return_value=sample.binance_usdt)),
            patch.object(service, "_fetch_cucuta_cop_rates", new=AsyncMock(return_value=sample.cucuta_cop)),
        ):
            first = await service.get_all_rates()
            second = await service.get_all_rates()
            self.assertEqual(first, second)
            self.assertEqual(mock_bcv.await_count, 2)

            await service.get_all_rates(force_refresh=True)
            self.assertEqual(mock_bcv.await_count, 4)

    async def test_get_all_rates_falls_back_to_previous_cache_on_partial_failure(self):
        service = RateService()
        sample = _sample_rates()
        service._cached_rates = sample

        with (
            patch.object(
                service,
                "_fetch_bcv_rate",
                new=AsyncMock(side_effect=[RuntimeError("bcv down"), sample.bcv_eur]),
            ),
            patch.object(service, "_fetch_binance_p2p_rates", new=AsyncMock(return_value=sample.binance_usdt)),
            patch.object(service, "_fetch_cucuta_cop_rates", new=AsyncMock(return_value=sample.cucuta_cop)),
        ):
            result = await service.get_all_rates(force_refresh=True)
            self.assertTrue(result.bcv_usd.is_fallback)
            self.assertFalse(result.bcv_eur.is_fallback)
            self.assertEqual(result.bcv_usd.rate, 900.0)

    async def test_convert_all_supported_pairs(self):
        service = RateService()
        sample = _sample_rates()

        with patch.object(service, "get_all_rates", new=AsyncMock(return_value=sample)):
            usd_ves = await service.convert(10, "USD", "VES", "bcv_usd")
            self.assertEqual(usd_ves.converted_amount, 9000.0)

            ves_usd = await service.convert(9000, "VES", "USD", "bcv_usd")
            self.assertEqual(ves_usd.converted_amount, 10.0)

            cop_usd = await service.convert(6600, "COP", "USD", "cucuta_cop_usd")
            self.assertEqual(cop_usd.converted_amount, 2.0)

            usd_cop = await service.convert(2, "USD", "COP", "cucuta_cop_usd")
            self.assertEqual(usd_cop.converted_amount, 6600.0)

            cop_ves = await service.convert(1000, "COP", "VES", "cucuta_cop")
            self.assertEqual(cop_ves.converted_amount, 318.2)

            eur_usd = await service.convert(9, "EUR", "USD", "bcv_eur")
            self.assertEqual(eur_usd.converted_amount, 10.0)

            same = await service.convert(50, "USD", "USD", "bcv_usd")
            self.assertEqual(same.converted_amount, 50.0)
            self.assertEqual(same.applied_rate, 1.0)


if __name__ == "__main__":
    unittest.main()
