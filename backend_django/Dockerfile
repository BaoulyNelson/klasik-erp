FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_DEBUG=false

WORKDIR /app/backend_django

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN adduser --disabled-password --gecos "" klasik \
    && mkdir -p /app/backend_django/media /app/backend_django/staticfiles \
    && chmod +x /app/backend_django/scripts/container-entrypoint.sh \
    && chown -R klasik:klasik /app/backend_django

USER klasik

EXPOSE 8000

ENTRYPOINT ["/app/backend_django/scripts/container-entrypoint.sh"]
