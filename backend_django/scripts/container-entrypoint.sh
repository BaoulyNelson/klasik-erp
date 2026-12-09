#!/bin/sh
set -eu

cd /app/backend_django

python manage.py makemigrations --noinput
python manage.py migrate --noinput

if [ "${DJANGO_CACHE_BACKEND:-locmem}" = "database" ]; then
  python manage.py createcachetable --verbosity=0 || true
fi

python manage.py collectstatic --noinput

exec gunicorn config.wsgi:application \
  --bind 0.0.0.0:8000 \
  --workers "${GUNICORN_WORKERS:-3}" \
  --timeout "${GUNICORN_TIMEOUT:-60}"
