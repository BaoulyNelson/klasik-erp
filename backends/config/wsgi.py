"""Point d'entrée WSGI pour déploiement Gunicorn."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backends.config.settings")
application = get_wsgi_application()
