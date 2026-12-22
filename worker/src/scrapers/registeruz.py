from __future__ import annotations
import logging
import os
from pathlib import Path
from typing import Optional

from .base import BaseScraper
from ..models import ScrapedSource

logger = logging.getLogger(__name__)


class RegisterUzScraper(BaseScraper):
    """Scraper pre Register účtovných závierok — používa RÚZ Open API (bez Playwright)."""

    source_type = "REGISTER_UZ"
    _no_results_msg = "Subjekt nie je evidovaný v Registri účtovných závierok."

    async def run(self, *, ico: str, output_dir: Path, **kwargs) -> ScrapedSource:
        try:
            from src.ruz_api import download_ifrs_reports

            from src.config import settings as _cfg
            ruz_dir = str(Path(_cfg.results_dir).parent / "assets" / ico)
            os.makedirs(ruz_dir, exist_ok=True)

            logger.info(f"[{self.source_type}] Sťahujem závierky cez RÚZ API pre IČO {ico} do {ruz_dir}")
            files = await download_ifrs_reports(ico, max_years=_cfg.ruz_max_years, output_dir=ruz_dir)

            # Check for entity-not-found sentinel (legitimate: firm not in RÚZ)
            if files == ["__ENTITY_NOT_FOUND__"]:
                logger.info(f"[{self.source_type}] IČO {ico} nie je v Registri účtovných závierok (legitimate)")
                return self._make_result(
                    status="SUCCESS",
                    file_path=None,
                    status_message=f"Subjekt nie je evidovaný v Registri účtovných závierok.",
                    findings=self._no_results_msg,
                )

            # Check for data-not-public sentinel (legitimate: statements exist but are non-public)
            if files == ["__DATA_NOT_PUBLIC__"]:
                logger.info(f"[{self.source_type}] IČO {ico}: závierky existujú ale údaje sú neverejné")
                return self._make_result(
                    status="SUCCESS",
                    file_path=None,
                    status_message=f"Účtovné závierky tejto spoločnosti nie sú verejne dostupné.",
                    findings="Spoločnosť má v Registri účtovných závierok podané výkazy, ale údaje sú označené ako neverejné (typické pre pobočky zahraničných spoločností, banky a poisťovne).",
                )

            # Check for no-statements sentinel (legitimate: entity exists in RÚZ with 0 filings)
            if files and len(files) == 1 and files[0].startswith("__NO_STATEMENTS__"):
                from datetime import datetime
                raw_sentinel = files[0]
                founded_iso = raw_sentinel.split(":", 1)[1].strip() if ":" in raw_sentinel else ""
                founded_year = None
                date_sk = ""
                if founded_iso:
                    try:
                        dt = datetime.strptime(founded_iso[:10], "%Y-%m-%d")
                        founded_year = dt.year
                        date_sk = dt.strftime("%d.%m.%Y")
                    except ValueError:
                        pass

                now = datetime.now()
                if founded_year and founded_year >= now.year:
                    next_year = founded_year + 1
                    status_msg = f"Účtovné závierky zatiaľ nie sú dostupné — spoločnosť vznikla v roku {founded_year} ({date_sk})."
                    findings_msg = (
                        f"Spoločnosť bola založená {date_sk} (v tom istom roku, v ktorom sa generuje report) — "
                        f"prvé účtovné obdobie ešte neskončilo, preto zatiaľ nemá v Registri účtovných závierok uloženú účtovnú závierku "
                        f"(prvá zákonná lehota: 31.03.{next_year})."
                    )
                elif founded_year and founded_year == now.year - 1 and now.month <= 6:
                    status_msg = f"Účtovná závierka za rok {founded_year} zatiaľ nie je v RÚZ zverejnená (v zákonnej lehote)."
                    findings_msg = (
                        f"Spoločnosť bola založená {date_sk} — prvá účtovná závierka za rok {founded_year} zatiaľ nie je v Registri účtovných závierok zverejnená "
                        f"(zákonná lehota na podanie je 31.03.{now.year}, resp. 30.06.{now.year} pri odklade daňového priznania)."
                    )
                elif founded_year:
                    status_msg = f"Subjekt (vznik {date_sk}) nemá v Registri účtovných závierok uložené žiadne účtovné závierky."
                    findings_msg = (
                        f"Spoločnosť je evidovaná v Registri účtovných závierok (založená {date_sk}), "
                        f"ale nemá uložené žiadne účtovné závierky."
                    )
                else:
                    status_msg = "Subjekt zatiaľ nemá v Registri účtovných závierok uložené žiadne účtovné závierky."
                    findings_msg = (
                        "Spoločnosť je evidovaná v Registri účtovných závierok, ale zatiaľ nemá uložené žiadne účtovné závierky "
                        "(typické pre novozaložené spoločnosti)."
                    )

                logger.info(f"[{self.source_type}] IČO {ico}: {status_msg}")
                return self._make_result(
                    status="SUCCESS",
                    file_path=None,
                    status_message=status_msg,
                    findings=findings_msg,
                )

            if not files:
                # Distinguish between "firm not in RÚZ" and "API failure"
                # Check if entity exists by looking at cache dir — if API found entity ID but no files,
                # it's likely an API failure or entity has no statements
                logger.warning(f"[{self.source_type}] Žiadne súbory stiahnuté pre IČO {ico} — možný výpadok RÚZ API alebo firma nemá závierky")
                return self._make_result(
                    status="UNAVAILABLE",
                    file_path=None,
                    status_message=f"RÚZ API: nepodarilo sa stiahnuť závierky pre IČO {ico} — skúste vygenerovať report znovu.",
                    findings=f"Účtovné závierky sa nepodarilo stiahnuť — register môže byť dočasne nedostupný. Informáciu môžete dohľadať na: www.registeruz.sk/",
                )

            pdf_files = [f for f in files if f.endswith(".pdf")]
            txt_files = [f for f in files if f.endswith(".txt")]

            primary_pdf = await self._merge_all_pdfs(pdf_files, ico, output_dir)
            page_count = self._count_pages(primary_pdf) if primary_pdf else 0

            findings_parts = [f"Účtovná závierka nájdená pre IČO {ico} v Registri účtovných závierok."]
            if pdf_files:
                findings_parts.append(f"Stiahnutých {len(pdf_files)} PDF súborov (závierky/výročné správy).")
            if txt_files:
                findings_parts.append(f"Stiahnutých {len(txt_files)} textových súborov (štruktúrované tabuľky).")

            return self._make_result(
                status="SUCCESS",
                file_path=primary_pdf,
                page_count=page_count,
                status_message=f"Účtovné závierky pre IČO {ico} stiahnuté cez API ({len(files)} súborov).",
                findings="\n".join(findings_parts),
                raw_data=files,
            )

        except Exception as e:
            logger.exception(f"[{self.source_type}] Chyba pri IČO {ico}: {e}")
            return self._make_result(
                status="FAILED",
                file_path=None,
                status_message=f"Interná chyba: {str(e)}",
            )

    async def _merge_all_pdfs(self, pdf_files: list[str], ico: str, output_dir: Path) -> Optional[str]:
        """Zlúči všetky stiahnuté PDF do jedného súboru pre compiler."""
        if not pdf_files:
            return None
        if len(pdf_files) == 1:
            return pdf_files[0]

        import fitz
        merged_path = str(output_dir / f"{self.source_type}_{ico}.pdf")
        merged_doc = fitz.open()
        for pdf_path in pdf_files:
            try:
                doc = fitz.open(pdf_path)
                merged_doc.insert_pdf(doc)
                doc.close()
            except Exception as e:
                logger.warning(f"[{self.source_type}] Chyba pri mergovaní {pdf_path}: {e}")
        merged_doc.save(merged_path)
        merged_doc.close()
        logger.info(f"[{self.source_type}] Zlúčených {len(pdf_files)} PDF → {merged_path}")
        return merged_path

    @staticmethod
    def _count_pages(file_path: Optional[str]) -> int:
        if not file_path or not os.path.exists(file_path):
            return 0
        try:
            import fitz
            doc = fitz.open(file_path)
            count = len(doc)
            doc.close()
            return count
        except Exception:
            return 0
