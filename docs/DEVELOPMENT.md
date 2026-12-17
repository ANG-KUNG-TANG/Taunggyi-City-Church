# Developer setup and contribution guide

**Baseline:** 17 December 2026 / `400e2ce`

## 1. Prerequisites

Git, Python 3.14, uv, Node.js 22.x, npm and a local PostgreSQL instance. Existing developers should retain their working environment instead of recreating it. Use a local or dedicated test database, not the hosted Production database.

## 2. Backend (from repository root)

```sh
cd backend
uv sync --locked
```

For a new setup only, copy `.env.example` to `.env` and fill in local database credentials, `DJANGO_SETTINGS_MODULE=config.settings.dev`, `DEBUG=True`, `CACHE_BACKEND=locmem` and independent development secrets. Do not overwrite an existing `.env`. Generate keys locally using `python -c 'import secrets; print(secrets.token_hex(64))'` and store privately; never paste them into Git or chat. The `.env.example` is the source for additional local variables. Confirm database host/name before migrations.

```sh
uv run --locked python manage.py check
uv run --locked python manage.py migrate
uv run --locked python manage.py runserver 127.0.0.1:8000
```

The migration command changes the database; execute only against a verified local/test database. For initial staff on a fresh, empty database, use the interactive `uv run --locked python manage.py bootstrap_tcc_staff` command (review its `--help` and choose the authorized initial role). Create later staff accounts through the Administrator UI. Keep test passwords unique and private.

## 3. Frontend (separate terminal, repository root)

```sh
cd frontend
npm ci
npm run dev
```

Vite's local proxy forwards `/api` to `http://127.0.0.1:8000`. Open the local URL printed by Vite. Do not set frontend secrets. Vercel's rewrite is separate from the local Vite proxy.

## 4. Quality checks

Backend, from `backend/` with local test DB configured:

```sh
uv run --locked python -m black --check .
uv run --locked python -m flake8 apps/ --count --select=E9,F63,F7,F82 --show-source --statistics
uv run --locked python manage.py check
uv run --locked python manage.py makemigrations --check --dry-run
uv run --locked python -m pytest -q
```

Frontend, from `frontend/`:

```sh
npm run check
```

This runs Prettier, Oxlint, TypeScript, Vitest and the build. For an isolated routing formatting issue: `npx prettier vercel.json --write` then `npm run format:check`.

Install existing pre-commit hooks with `uv run --locked pre-commit install` from the backend working environment if not already installed. Match the committed hook versions rather than invoking unrelated global tools. Earlier Black and Flake8 hooks passed; the backend test baseline is historical (893 tests / 424 subtests).

## 5. Git workflow

From the repository root, start from a clean working tree and current `main` (or approved development base). Create a small descriptive feature branch, commit, push, open a PR, review diff and CI, and merge only after approval. Vercel deploys `main` to Production by default, so treat merge as a release action. Do not merge unreviewed migrations or test data. Never force-push shared branches.

```sh
git status --short
git switch main
git pull --ff-only origin main
git switch -c docs/project-handover
```

The proposed documentation pack may be copied into this branch after checking for existing `docs/` files; review differences rather than blindly replacing documents.

## 6. Dependency management debt

`backend/pyproject.toml` and `uv.lock` are used for Vercel and local uv workflow. The verified `.github/workflows/python-package.yml` still installs `requirements/development.txt`, audits it and checks Docker. Plan a separate CI migration PR; preserve audit, Docker, migration and test gates. Do not delete legacy requirements until every consumer is migrated and verified.
