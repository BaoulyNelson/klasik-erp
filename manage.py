#!/usr/bin/env python
"""Point d'entrée utilitaire Django pour les tâches d'administration de Klasik ERP."""
import os
import sys
from pathlib import Path


def main() -> None:
    sys.path.insert(0, str(Path(__file__).resolve().parent / "backends"))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backends.config.settings")
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Impossible d'importer Django. Vérifiez que votre environnement virtuel "
            "est activé et que les paquets de requirements.txt sont installés."
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
