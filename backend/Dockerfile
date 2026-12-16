FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

ENV DJANGO_SETTINGS_MODULE=config.settings.deploy

WORKDIR /app

COPY requirements/base.txt \
     requirements/production.txt \
     ./requirements/

RUN python -m pip install --no-cache-dir \
    -r requirements/production.txt \
    && python -m pip check

COPY . .

RUN mkdir -p logs staticfiles media

EXPOSE 8000

CMD ["daphne", "--access-log", "/dev/null", "-b", "0.0.0.0", "-p", "8000", "config.asgi:application"]
