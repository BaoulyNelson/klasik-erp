#!/usr/bin/env python3
"""Sauvegarde horodatée et rétention des dumps MySQL pour Klasik ERP."""
import argparse
import gzip
import os
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path


def _valeur_option_mysql(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n") + '"'


def main() -> int:
    parser = argparse.ArgumentParser(description="Sauvegarde MySQL compressée (.sql.gz).")
    parser.add_argument(
        "--output-dir",
        default=os.getenv("BACKUP_DIR", "backups"),
        help="Dossier de destination des sauvegardes.",
    )
    parser.add_argument(
        "--keep-days",
        type=int,
        default=int(os.getenv("BACKUP_KEEP_DAYS", "14")),
        help="Nombre de jours de rétention avant purge automatique.",
    )
    args = parser.parse_args()

    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backends"))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backends.config.settings")
    from django.conf import settings

    database = settings.DATABASES["default"]
    mysqldump = shutil.which("mysqldump")
    if mysqldump is None:
        raise SystemExit("L'outil mysqldump est introuvable dans le PATH.")
    dossier = Path(args.output_dir).resolve()
    dossier.mkdir(parents=True, exist_ok=True)

    horodatage = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    cible = dossier / f"klasik_erp_{horodatage}.sql.gz"

    fichier_options = tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", suffix=".cnf", delete=False
    )
    try:
        fichier_options.write("[client]\n")
        for cle, valeur in (
            ("host", database["HOST"]),
            ("port", str(database["PORT"])),
            ("user", database["USER"]),
            ("password", database["PASSWORD"]),
        ):
            fichier_options.write(f"{cle}={_valeur_option_mysql(valeur)}\n")
        fichier_options.close()

        os.chmod(fichier_options.name, 0o600)
        proc = subprocess.Popen(
            [
                mysqldump,
                f"--defaults-extra-file={fichier_options.name}",
                "--single-transaction",
                "--routines",
                "--events",
                "--triggers",
                database["NAME"],
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        try:
            assert proc.stdout is not None
            with gzip.open(cible, "wb", compresslevel=6) as gz:
                shutil.copyfileobj(proc.stdout, gz)
            _, stderr = proc.communicate()
        finally:
            if proc.stdout:
                proc.stdout.close()

        if proc.returncode != 0:
            if cible.exists():
                cible.unlink()
            raise SystemExit(
                f"Échec mysqldump ({proc.returncode}): {stderr.decode(errors='replace')}"
            )
    finally:
        if not fichier_options.closed:
            fichier_options.close()
        Path(fichier_options.name).unlink(missing_ok=True)

    os.chmod(cible, 0o600)

    limite = time.time() - max(1, args.keep_days) * 86400
    purges = 0
    for fichier in dossier.glob("klasik_erp_*.sql.gz"):
        if fichier.stat().st_mtime < limite:
            fichier.unlink()
            purges += 1

    print(f"Sauvegarde créée : {cible} (anciennes purgées : {purges})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
