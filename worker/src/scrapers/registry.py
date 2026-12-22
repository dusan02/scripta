from __future__ import annotations
import asyncio
import logging
import time
from pathlib import Path
from typing import Callable, Dict, List, Optional, Type

from playwright.async_api import Browser

from .base import BaseScraper
from .orsr import OrsrScraper
from .rpo import RpoScraper
from .obchodny_vestnik import ObchodnyVestnikXmlScraper
from .insolvency import InsolvencyScraper
from .rpvs import RpvsScraper
from .ncrzp import NcrzpScraper
from .ncrd import NcrdScraper
from .fs import FinancnaSpravaScraper
from .fs_dph_rusenie import FsDphRusenieScraper
from .fs_dph_vymazani import FsDphVymazaniScraper
from .fs_danove_subjekty import FsDanoveSubjektyScraper
from .fs_dan_z_prijmov import FsDanZPrijmovScraper
from .fs_dph_nadmerny_odpocet import FsDphNadmernyOdpocetScraper
from .fs_dph_registrovani import FsDphRegistrovaniScraper
from .fs_dan_prijmov_reg import FsDanPrijmovRegistrovaniScraper
from .fs_danove_dlznici import FsDanoveDlzniciScraper
from .registeruz import RegisterUzScraper
from .crz import CrzScraper
from .uvo import UvoScraper
from .poverenia import PovereniaScraper
from .diskvalifikacie import DiskvalifikacieScraper
from .sp_dlznici import SpDlzniciScraper
from .vszp_dlznici import VszpDlzniciScraper
from .dovera_dlznici import DoveraDlzniciScraper
from .union_dlznici import UnionDlzniciScraper
from .rozhodnutia import RozhodnutiaScraper
from ..models import ScrapedSource
from src.log_helpers import log_scraper_result, get_correlation_id

# FS scrapery zdieľajú rovnakú URL — obmedzíme paralelizmus aby FS server
# nerobil rate-limiting / timeout
_FS_SOURCE_TYPES = {
    "FINANCNA_SPRAVA", "FS_DPH_RUSENIE", "FS_DPH_VYMAZANI", "FS_DANOVE_SUBJEKTY",
    "FS_DAN_Z_PRIJMOV", "FS_DPH_NADMERNY_ODPOCET", "FS_DPH_REGISTROVANI",
    "FS_DAN_PRIJMOV_REG", "FS_DANOVE_DLZNICI",
}

# API scrapery — nepotrebujú browser context, neblokujú global_semaphore
_API_SOURCE_TYPES = {
    "REGISTER_UZ",
    "OBCHODNY_VESTNIK",
}

# Globálny limit súbežných scraperov — 8 contextov je bezpečné pre 8GB server
# Semafóry sa vytvárajú lazy vnútri run_scrapers, aby sa naviazali na správny event loop.

logger = logging.getLogger(__name__)

# Deaktivované zdroje — preskočia sa bezpečne aj keby prišli zo staršej úlohy alebo nastavení
_DISABLED_SOURCE_TYPES = {"ZRSR"}

# Registrácia scraperov podľa SourceType.
_SCRAPER_REGISTRY: Dict[str, Type[BaseScraper]] = {
    "ORSR": OrsrScraper,
    "RPO": RpoScraper,
    "OBCHODNY_VESTNIK": ObchodnyVestnikXmlScraper,
    "INSOLVENCY": InsolvencyScraper,
    "RPVS": RpvsScraper,
    "NCRZP": NcrzpScraper,
    "NCRD": NcrdScraper,
    "FINANCNA_SPRAVA": FinancnaSpravaScraper,
    "FS_DPH_RUSENIE": FsDphRusenieScraper,
    "FS_DPH_VYMAZANI": FsDphVymazaniScraper,
    "FS_DANOVE_SUBJEKTY": FsDanoveSubjektyScraper,
    "FS_DAN_Z_PRIJMOV": FsDanZPrijmovScraper,
    "FS_DPH_NADMERNY_ODPOCET": FsDphNadmernyOdpocetScraper,
    "FS_DPH_REGISTROVANI": FsDphRegistrovaniScraper,
    "FS_DAN_PRIJMOV_REG": FsDanPrijmovRegistrovaniScraper,
    "FS_DANOVE_DLZNICI": FsDanoveDlzniciScraper,
    "SP_DLZNICI": SpDlzniciScraper,
    "VSZP_DLZNICI": VszpDlzniciScraper,
    "DOVERA_DLZNICI": DoveraDlzniciScraper,
    "UNION_DLZNICI": UnionDlzniciScraper,
    "REGISTER_UZ": RegisterUzScraper,
    "CRZ": CrzScraper,
    "UVO": UvoScraper,
    "POVERENIA": PovereniaScraper,
    "DISKVALIFIKACIE": DiskvalifikacieScraper,
    "ROZHODNUTIA": RozhodnutiaScraper,
}

# Scrapery, ktoré závisia na výsledku iného scraperu (potrebujú company_name).
# Mapa: source_type -> zdroj company_name
_DEPENDS_ON: Dict[str, str] = {
    "FINANCNA_SPRAVA": "ORSR",
    "DISKVALIFIKACIE": "ORSR",
    "RPO": "ORSR",
}


def get_scraper(source_type: str) -> Type[BaseScraper]:
    try:
        return _SCRAPER_REGISTRY[source_type]
    except KeyError:
        raise ValueError(f"Unknown source type: {source_type}")


# Per-scraper timeout — jeden pomalý register nezrúši celý batch
# Default 180s (zvýšené z 90s — slovenské štátne weby sú pomalé, najmä Dovera, SP, RPO).
# Pomalé browser scrapery dostávajú viac času; API scrapery menej.
_SCRAPER_TIMEOUT = 180  # backward-compat alias (test imports this)
_SCRAPER_TIMEOUT_DEFAULT = 180
_SCRAPER_TIMEOUTS: Dict[str, int] = {
    # API scrapery — rýchle, nepotrebujú browser
    "REGISTER_UZ": 60,
    # Vestník: 50 strán × 0.5s delay + HTTP = ~40s. 90s dáva margin pre pomalé API.
    "OBCHODNY_VESTNIK": 90,
    "ROZHODNUTIA": 45,
    # Rýchle browser scrapery
    "ORSR": 60,
    "INSOLVENCY": 90,
    "RPVS": 120,
    "UVO": 90,
    "CRZ": 120,
    "POVERENIA": 120,
    "NCRZP": 120,
    "NCRD": 120,
    "DISKVALIFIKACIE": 120,
    # FS scrapery — zdieľajú server, pomalé
    "FINANCNA_SPRAVA": 120,
    "FS_DPH_RUSENIE": 120,
    "FS_DPH_VYMAZANI": 120,
    "FS_DANOVE_SUBJEKTY": 120,
    "FS_DAN_Z_PRIJMOV": 120,
    "FS_DPH_NADMERNY_ODPOCET": 120,
    "FS_DPH_REGISTROVANI": 120,
    "FS_DAN_PRIJMOV_REG": 120,
    # Najpomalsie browser scrapery — štátne dlžnícke registre
    "SP_DLZNICI": 150,
    "VSZP_DLZNICI": 150,
    "DOVERA_DLZNICI": 150,
    "UNION_DLZNICI": 150,
    # RPO — React SPA, pomalé načítanie
    "RPO": 150,
}


def _get_scraper_timeout(source_type: str) -> int:
    """Vráti per-scraper timeout v sekundách."""
    return _SCRAPER_TIMEOUTS.get(source_type, _SCRAPER_TIMEOUT_DEFAULT)


async def run_scrapers(
    sources: List[str],
    *,
    output_dir: Path,
    browser: Browser,
    target_type: str,
    ico: Optional[str] = None,
    orsr_extract_type: Optional[str] = "CURRENT",
    crz_date_from: Optional[str] = None,
    rozhodnutia_date_from: Optional[str] = None,
    on_source_done: Optional[Callable[[ScrapedSource], None]] = None,
    report_language: str = "sk",
    disable_circuit_breaker: bool = False,
    company_name: Optional[str] = None,
    company_city: Optional[str] = None,
    timeout_overrides: Optional[Dict[str, int]] = None,
    max_concurrency: Optional[int] = None,
) -> List[ScrapedSource]:
    """Spustí scrapery — nezávislé paralelne; závislé sa spustia hneď ako ich
    dependencia skončí (paralelne s ostatnými nezávislými).
    Ak je zadaný on_source_done, zavolá sa ihneď po dokončení každého scraperu.

    Pri CancelledError (napr. globálny timeout) vráti už dokončené čiastočné výsledky
    namiesto zahodenia všetkého.

    disable_circuit_breaker: Ak True, circuit breaker sa ignoruje — každý scraper
    sa skúsi aspoň raz. Používa sa pre single-report mode (user čaká na výsledok),
    na rozdiel od bulk processing kde circuit breaker šetrí API calls.

    timeout_overrides: Voliteľné per-source prepísanie timeoutu v sekundách.
    Používa sa pre live-check, kde user čaká v UI — kratšie timeouty než report
    mode (150-180s) znamenajú rýchlejšie UNAVAILABLE namiesto dlhého čakania."""

    # Odfiltruj deaktivované zdroje (napr. ZRSR), aby staré nastavenia alebo retry úlohy nezhodili batch
    skipped_disabled = [s for s in sources if s in _DISABLED_SOURCE_TYPES]
    if skipped_disabled:
        logger.info(f"[Registry] Preskakujem deaktivované zdroje: {skipped_disabled}")
        sources = [s for s in sources if s not in _DISABLED_SOURCE_TYPES]

    # Semafóry vytvárame tu (nie na module úrovni), aby sa naviazali na aktuálny event loop.
    # FS semaphore 2 — FS scrapery zdieľajú rovnaký server, 2 súbežné minimalizujú rate-limiting/timeouty.
    fs_semaphore = asyncio.Semaphore(2)
    # Všetky browser scrapery — default 3 sloty zabraňujú CPU/RAM zahlteniu browserless na 2 vCPU VPS
    # (predtým 8 slotov spôsobovalo hromadné 90s timeouty na RPVS, CRZ).
    concurrency_limit = max_concurrency or 3
    global_semaphore = asyncio.Semaphore(concurrency_limit)

    # Rozdelíme na nezávislé a závislé scrapery.
    # KRITICKÉ PORADIE: Zdroje, na ktorých závisia iné scrapery (napr. ORSR → RPO, FINANCNA_SPRAVA,
    # DISKVALIFIKACIE), musia štartovať ako PRVÉ (slot #1), aby závislé scrapery nečakali ~140s na koniec frontu!
    _dep_providers = set(_DEPENDS_ON.values())
    independent = sorted(
        [s for s in sources if s not in _DEPENDS_ON],
        key=lambda s: (0 if s in _dep_providers else (1 if s in _API_SOURCE_TYPES else 2)),
    )
    dependent = [s for s in sources if s in _DEPENDS_ON]

    results_by_source: Dict[str, ScrapedSource] = {}

    def _notify_done(result: ScrapedSource) -> None:
        """Bezpečne zavolá on_source_done — zlyhanie callbacku nesmie zabiť
        scraper. Finálny zápis všetkých výsledkov robí fallback slučka vo
        volajúcom kóde, callback je len pre postupný progress."""
        if not on_source_done:
            return
        try:
            on_source_done(result)
        except Exception as cb_err:
            logger.warning(f"on_source_done callback zlyhal pre {result.source_type}: {cb_err}")

    async def run_one(source_type: str, **extra_kwargs) -> ScrapedSource:
        # Circuit breaker — ak register/API je nedostupný, preskoč.
        # V single-report mode (disable_circuit_breaker=True) sa ignoruje —
        # user čaká na výsledok a chce maximálnu úspešnosť, nie skip.
        from .base import circuit_is_open, circuit_record_success, circuit_record_failure
        if not disable_circuit_breaker and circuit_is_open(source_type):
            logger.info(f"[CircuitBreaker] {source_type} je otvorený — preskakujem.")
            result = ScrapedSource(
                source_type=source_type,
                status="UNAVAILABLE",
                status_message=f"Register {source_type} je dočasne nedostupný (circuit breaker).",
            )
            _notify_done(result)
            return result

        scraper_cls = get_scraper(source_type)
        scraper = scraper_cls(browser=browser)
        is_fs = source_type in _FS_SOURCE_TYPES
        is_api = source_type in _API_SOURCE_TYPES
        _t_start = time.perf_counter()
        logger.debug(f"[TIMING] ▶ {source_type} START")
        try:
            if is_api:
                semaphores = []
            elif is_fs:
                semaphores = [global_semaphore, fs_semaphore]
            else:
                semaphores = [global_semaphore]
            # Queue timeout — ak scraper čaká na semafor príliš dlho, vráť UNAVAILABLE
            # namiesto čakania nekonečne. Dependent scrapery (FINANCNA_SPRAVA, RPO,
            # DISKVALIFIKACIE — závisia na ORSR) štartujú neskôr a všetkých 5 browser
            # slotov môže byť obsadených pomalými scrapermi (DOVERA, SP_DLZNICI — 80-120s).
            # Pre dependent scrapery dávame 220s (môžu čakať 2 vlny po 5 slotoch),
            # pre nezávislé 150s (štartujú hneď, stačí 1 vlna).
            _SEMAPHORE_QUEUE_TIMEOUT = 220 if source_type in _DEPENDS_ON else 150
            acquired_semaphores = []
            try:
                for sem in semaphores:
                    try:
                        await asyncio.wait_for(sem.acquire(), timeout=_SEMAPHORE_QUEUE_TIMEOUT)
                        acquired_semaphores.append(sem)
                    except asyncio.TimeoutError:
                        logger.warning(f"[TIMING] ✗ {source_type} semafor queue timeout ({_SEMAPHORE_QUEUE_TIMEOUT}s)")
                        queue_result = ScrapedSource(
                            source_type=source_type,
                            status="UNAVAILABLE",
                            status_message=f"Scraper čakal príliš dlho na semafor ({_SEMAPHORE_QUEUE_TIMEOUT}s).",
                        )
                        _notify_done(queue_result)
                        return queue_result

                _t_run = time.perf_counter()
                if _t_run - _t_start > 0.05:
                    logger.debug(f"[TIMING] {source_type} čakal na semafor: {_t_run - _t_start:.2f}s")
                # Per-scraper timeout — jeden pomalý register nezrúši celý batch
                _scraper_timeout = (timeout_overrides or {}).get(
                    source_type, _get_scraper_timeout(source_type)
                )
                result = await asyncio.wait_for(
                    scraper.run(
                        output_dir=output_dir,
                        target_type=target_type,
                        ico=ico,
                        orsr_extract_type=orsr_extract_type,
                        crz_date_from=crz_date_from,
                        rozhodnutia_date_from=rozhodnutia_date_from,
                        report_language=report_language,
                        **({"company_name": company_name} if company_name and "company_name" not in extra_kwargs else {}),
                        **({"company_city": company_city} if company_city and "company_city" not in extra_kwargs else {}),
                        **extra_kwargs,
                    ),
                    timeout=_scraper_timeout,
                )
            except asyncio.TimeoutError:
                logger.warning(f"[TIMING] ✗ {source_type} TIMEOUT po {_scraper_timeout}s")
                timeout_result = ScrapedSource(
                    source_type=source_type,
                    status="FAILED",
                    status_message=f"Scraper timeout ({_scraper_timeout}s)",
                )
                _notify_done(timeout_result)
                return timeout_result
            finally:
                for sem in reversed(acquired_semaphores):
                    sem.release()
            elapsed = time.perf_counter() - _t_start
            status = result.status if result else "UNKNOWN"
            # Circuit breaker — zaznamenaj výsledok
            if status == "SUCCESS":
                circuit_record_success(source_type)
            elif status in ("FAILED", "UNAVAILABLE"):
                circuit_record_failure(source_type)
            findings = result.findings or result.status_message or "" if result else ""
            log_scraper_result(source_type, status, findings, elapsed)
            if result:
                _notify_done(result)
            return result
        except BaseException as e:
            logger.debug(f"[TIMING] ✗ {source_type} CHYBA za {time.perf_counter() - _t_start:.2f}s: {type(e).__name__}")
            raise
        finally:
            await scraper._close()

    # 1. prechod — nezávislé scrapery paralelne
    # Závislé scrapery sa spustia hneď ako ich dependencia skončí (nie až po všetkých)
    pending_dependent: Dict[str, asyncio.Task] = {}

    async def _run_dependent_after(dep_source_type: str, dep_result: ScrapedSource) -> None:
        """Spustí závislé scrapery čo najskôr po dokončení dependencie."""
        company_name = None
        ic_dph = None
        persons = None
        if dep_result and dep_result.status == "SUCCESS":
            company_name = getattr(dep_result, "company_name", None)
            ic_dph = getattr(dep_result, "ic_dph", None)
            persons = getattr(dep_result, "persons", None)

        for source in dependent:
            if _DEPENDS_ON.get(source) != dep_source_type:
                continue

            # Zisti čo závislý scraper potrebuje
            extra_kwargs = {}
            if company_name:
                extra_kwargs["company_name"] = company_name
            if ic_dph:
                extra_kwargs["ic_dph"] = ic_dph
            if persons:
                extra_kwargs["persons"] = persons

            if not extra_kwargs:
                logger.info(f"[{source}] Preskakujem — dependencia {dep_source_type} neposkytla potrebné údaje.")
                skip_result = ScrapedSource(
                    source_type=source,
                    status="UNAVAILABLE",
                    status_message=f"Závislosť {dep_source_type} neposkytla potrebné údaje.",
                )
                results_by_source[source] = skip_result
                _notify_done(skip_result)
                continue

            task = asyncio.ensure_future(run_one(source, **extra_kwargs))
            pending_dependent[source] = task

    async def _run_independent(source_type: str) -> ScrapedSource:
        result = await run_one(source_type)
        # Ak je táto dependencia pre nejaký závislý scraper, spustíme ho hneď
        if source_type in _DEPENDS_ON.values():
            await _run_dependent_after(source_type, result)
        return result

    tasks = [_run_independent(source) for source in independent]
    # Používame asyncio.gather(return_exceptions=True) — pri CancelledError
    # (napr. globálny timeout z main.py) sa už dokončené scrapery zachovajú.
    raw_results = await asyncio.gather(*tasks, return_exceptions=True)

    for source, res in zip(independent, raw_results):
        if isinstance(res, BaseException):
            if isinstance(res, asyncio.CancelledError):
                # Pri cancel zachovaj ako FAILED (timeout/cancel z vonku)
                results_by_source[source] = ScrapedSource(
                    source_type=source,
                    status="FAILED",
                    status_message="Scraper cancelled (global timeout)",
                )
            else:
                err_msg = str(res)[:200] if str(res) else type(res).__name__
                logger.error(f"[{source}] Nečakaná chyba v gather: {err_msg}", exc_info=res)
                # Nahlás browser/context crash BrowserManageru
                err_str = str(res).lower()
                if "has been closed" in err_str or "target page" in err_str:
                    try:
                        from src.browser_manager import browser_manager
                        browser_manager.report_browser_crash(res)
                    except Exception:
                        pass
                results_by_source[source] = ScrapedSource(
                    source_type=source,
                    status="FAILED",
                    status_message=f"Interná chyba scrapera — skúste vygenerovať report znovu.",
                )
        else:
            results_by_source[source] = res

    # Počkáme na závislé scrapery ktoré sa spustili paralelne
    if pending_dependent:
        dep_results = await asyncio.gather(*pending_dependent.values(), return_exceptions=True)
        for source, res in zip(pending_dependent.keys(), dep_results):
            if isinstance(res, BaseException):
                if isinstance(res, asyncio.CancelledError):
                    results_by_source[source] = ScrapedSource(
                        source_type=source,
                        status="FAILED",
                        status_message="Scraper cancelled (global timeout)",
                    )
                else:
                    err_msg = str(res)[:200] if str(res) else type(res).__name__
                    logger.error(f"[{source}] Nečakaná chyba v dependent gather: {err_msg}", exc_info=res)
                    results_by_source[source] = ScrapedSource(
                        source_type=source,
                        status="FAILED",
                        status_message="Interná chyba scrapera — skúste vygenerovať report znovu.",
                    )
            else:
                results_by_source[source] = res

    # Safety net — závislé scrapery ktoré sa nespustili (dependencia nebola vybraná
    # alebo zlyhala výnimkou) označíme ako UNAVAILABLE, aby nevznikol KeyError.
    for source in dependent:
        if source in results_by_source:
            continue
        dependency = _DEPENDS_ON[source]
        skip_result = ScrapedSource(
            source_type=source,
            status="UNAVAILABLE",
            status_message=f"Závislosť {dependency} nebola dostupná — názov subjektu sa nezískal.",
        )
        results_by_source[source] = skip_result
        _notify_done(skip_result)

    # Vrátime v pôvodnom poradí
    # Log retry metrics súhrn (ak nejaké retrye nastali)
    from .base import log_retry_metrics
    log_retry_metrics()
    return [results_by_source[s] for s in sources]
