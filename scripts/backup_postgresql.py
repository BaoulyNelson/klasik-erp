#!/usr/bin/env python3
"""Sauvegarde horodatée et rétention des dumps PostgreSQL (pg_dump) pour Klasik ERP."""
import argparse
import gzip
import os
import shutil
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description="Sauvegarde PostgreSQL compressée (.sql.gz).")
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

    database_url = os.getenv("DATABASE_URL", "").strip()
    if not database_url:
        raise SystemExit("DATABASE_URL manquant dans l'environnement.")
    if shutil.which("pg_dump") is None:
        raise SystemExit("L'outil pg_dump est introuvable dans le PATH.")

    dossier = Path(args.output_dir).resolve()
    dossier.mkdir(parents=True, exist_ok=True)

    horodatage = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    cible = dossier / f"klasik_erp_{horodatage}.sql.gz"

    proc = subprocess.Popen(
        ["pg_dump", "--no-owner", "--no-acl", database_url],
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
        raise SystemExit(f"Échec pg_dump ({proc.returncode}): {stderr.decode(errors='replace')}")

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
