# CLAUDE.md — Soma

Soma — local-first персональная база здоровья: анализы, лекарства, визиты, диагнозы, аллергии, прививки, симптомы, вес, давление, образ жизни. Десктоп на Tauri 2 (React 19 + TS + Vite, SQLite через `tauri-plugin-sql` + Drizzle) и локальный stdio MCP-сервер `soma-mcp` (Bun), который читает/пишет ту же SQLite. Сеть не нужна, данные не покидают машину. Версия — в `package.json` (сейчас 0.12.0).

## Рантаймы (только через mise)

`mise.toml`: node 22.23.1, pnpm 10.33.0, bun 1.3.14, rust 1.96.0 (+ `rust-toolchain.toml` с clippy/rustfmt). Дубли: `.node-version`, `.bun-version`. Не ставить nvm/brew-node/rustup-тулчейны в обход mise. Контейнеры проекту не нужны; если понадобятся — только OrbStack. Supply-chain cooldown (pnpm `minimumReleaseAge`) не обходить.

## Команды

- Установка: `pnpm install --frozen-lockfile` (workspace: корень + `mcp/`, один `pnpm-lock.yaml`)
- Десктоп с hot reload: `pnpm tauri dev` (сам вызывает `pnpm mcp:sidecar && pnpm dev`, devUrl `localhost:1420`)
- Только фронт: `pnpm dev` (БД без Tauri-оболочки не работает)
- Сборка фронта: `pnpm build` (= `tsc --noEmit && vite build`); пакеты: `pnpm build:macos|linux|windows` → `artifacts/<os>/`
- Typecheck: `pnpm typecheck`, MCP: `pnpm mcp:typecheck`
- Lint/format: `pnpm lint`, `pnpm format:check` (`pnpm format` — пишет)
- Тесты: `pnpm test` (vitest run), `pnpm test:watch`, `pnpm coverage` (с порогами)
- Контент биомаркеров: `pnpm check:biomarker-info`
- Все JS-гейты разом: `pnpm verify` (format:check → lint → typecheck → mcp:typecheck → check:biomarker-info → coverage → build)
- Rust (из `src-tauri/`): `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
- Миграции: `pnpm db:generate` после правки `src/db/schema.ts`
- Версии: `pnpm version:check`; recovery CLI: `pnpm recover -- <args>` (крейт `soma-vault`, бинарь `soma-recover`)

### MCP-сервер (`mcp/`)

- Dev: `pnpm --filter soma-mcp dev` (= `bun run src/index.ts`); `.mcp.json` в корне запускает `bun run mcp/src/index.ts`
- Standalone-бинарь: `pnpm --filter soma-mcp build` → `mcp/dist/soma-mcp`
- Sidecar для Tauri: `pnpm mcp:sidecar` → `src-tauri/binaries/soma-mcp-<host-triple>` (триплет из `rustc -Vv`, override `SOMA_SIDECAR_TARGET`)
- Тесты MCP: `pnpm --filter soma-mcp test` (bun test: `guard.test.ts`, `tx.test.ts`)
- Путь к БД: `--db <path>` или `SOMA_DB`, иначе app config dir `com.soma.health/soma.db`
- Запись выключена по умолчанию; включается `SOMA_MCP_ALLOW_WRITES=1` в env клиента

## Карта репозитория

- `src/db/` — `schema.ts` (единый источник правды схемы), `migrations/` (генерит drizzle-kit, не править руками), `migrate.ts` (in-app мигратор на старте), `seed-biomarkers.ts` (словарь ~180 маркеров), `repos.ts`, `search*.ts` (FTS5), `guards.ts`, `tx-plans.ts`
- `src/ai/` — `providers/` (Anthropic/OpenAI/Gemini/OpenRouter за интерфейсом `AIProvider`), `pipeline/map.ts` (детерминированный маппинг), `import/` (реестр типов документов: extract → validate → review → save), `prompts.ts`, `model-registry.json`, `agent/` (чат-агент)
- `src/lib/` — чистая логика: `units.ts` (конвертации, флаги), `fuzzy.ts`, `clinical-date.ts`, `adherence.ts`, экспорт/PDF; `i18n/{en,ru}.ts`
- `src/content/biomarker-info.{en,ru}.ts` — справка по каждому маркеру
- `src/pages/`, `src/components/`, `src/app/` — UI, навигация, оболочка
- `mcp/src/` — `index.ts` (тулзы + server instructions), `db.ts`, `guard.ts`, `mapping.ts`, `tx.ts`, `attachments.ts`; импортирует `src/db/schema.ts`, `src/lib/fuzzy.ts` и журнал миграций напрямую
- `src-tauri/` — Rust-оболочка: `backup.rs` (.somabk, Argon2id + AES-256-GCM), `vault.rs` (шифрование БД at-rest), `mcp.rs` (регистрация MCP), `transaction.rs`; `crates/soma-vault/` — формат vault/KDF/архив без Tauri
- `scripts/` — сборка/setup под ОС, `build-sidecar.mjs`, `version.mjs`, `prepare-release.mjs`, `check-biomarker-info.ts`, dev-сиды
- `docs/` — PRD, `releasing.md`, `recovery.md`, `data-integrity-audit.md`, `motion.md`

## Инварианты данных

- Биомаркеры — только из словаря (`biomarker`: `canonicalName`, `category`, `aliases` EN/RU, `defaultUnit`, `refLow/refHigh`, `optimalLow/optimalHigh`, `direction`, `code` = LOINC где известен). Не выдумывать маркеры; новые — через seed или `isCustom`.
- Новый маркер в `seed-biomarkers.ts` требует записей в `biomarker-info.en.ts` и `.ru.ts` (все поля summary/high/low/affects), иначе падает `check:biomarker-info`.
- `isUserModified` — пользовательская правка seed-записи; `syncBiomarkers` на старте её не трогает.
- Значения хранятся в `defaultUnit`; флаг вне нормы считается против диапазона в этой единице. Молярные конвертации — per-analyte по LOINC-коду (`MOLAR_FACTORS` в `units.ts`); неизвестная конверсия → `null` и ручная проверка, не угадывать.
- Демографические диапазоны — `biomarker_reference_range` (sex/age/condition), `computeFlag`/`resolveRange` берут самый специфичный.
- Пороговые результаты хранят оператор (`<`, `<=`, `>`, `>=`) и значение как в бланке.
- Даты — ISO `YYYY-MM-DD`; будущие даты отклоняются (кроме планового курса лекарства). Лекарство — период (`endDate=null` = принимается), не больше одной активной строки на препарат.
- Импорт: модель не создаёт маркеры, маппинг — код (normalize → exact/alias → fuzzy → узкий AI-выбор), в БД ничего не попадает без подтверждения пользователя; `raw_label` сохраняется для аудита. Пороги fuzzy в `mcp/src/mapping.ts` синхронны с `src/ai/pipeline/map.ts`.
- Пайплайн AI вендор-агностичен: новые провайдеры — адаптеры в `src/ai/providers/`, модели — в `model-registry.json`, не хардкодить.

## Тесты

- Vitest, окружение node, только `src/**/*.test.ts`, рядом с модулем; алиас `@` → `src`. DOM и Tauri-рантайм в тестах не используются — выносить логику в чистые функции.
- Coverage считается только по критичному ядру (`units`, `fuzzy`, `pipeline/map`, `import/resolve`, `import/validate`, `db/guards`, `lib/releases`), пороги 90/90/90, branches 85 — не снижать.
- MCP — `bun:test` в `mcp/src/*.test.ts`. Rust — `cargo test` (нужны `dist/index.html` и стаб sidecar-бинаря, если их нет; см. `ci.yml`).

## Коммиты и ветки

- Conventional Commits на английском со скоупом: `feat(labs): …`, `fix(import): …`, `fix(vault): …`, `refactor(ui): …`, `docs(changelog): …`, `ci`, `chore`, `style`. Сообщение — что изменилось для пользователя, в повелительном наклонении.
- Фича/фикс обычно сопровождается отдельным коммитом `docs(changelog): record …` в секцию `[Unreleased]` `CHANGELOG.md` (Keep a Changelog).
- `release: vX.Y.Z` создаёт только workflow Release (bump всех версий + тег); руками не делать. Версии в `package.json`, `mcp/package.json`, `src-tauri/Cargo.toml`/`Cargo.lock` должны совпадать.
- `master` — стабильная; ветки `feature/<name>`, `fix/<name>`, squash-merge через PR (чеклист в `.github/pull_request_template.md`).

## Подводные камни

- ВНИМАНИЕ: `pnpm db:reset` и `pnpm seed:dev` работают с реальной БД приложения (`~/Library/Application Support/com.soma.health`, переопределяется `SOMA_APP_DIR`). На этой машине там личные медданные — не запускать без явного разрешения; для экспериментов задавать `SOMA_APP_DIR`/`SOMA_DB` на временную директорию.
- MCP из `.mcp.json` смотрит в ту же реальную БД. Не делать записей и не выводить медицинские данные в логи, тесты, фикстуры, коммиты.
- Изменил схему → `pnpm db:generate` и закоммить миграцию: CI делает `git diff --exit-code src/db/migrations`. MCP отказывается писать, если схема БД не совпадает с миграциями чекаута.
- При vault-шифровании на выходе `soma.db` удаляется и остаётся `soma.db.vault`; MCP проверяет, что держит живой файл, — не убирать эту проверку (`guard.ts`).
- `src-tauri/binaries/` и `dist/` в `.gitignore`; `tauri build/dev` требует собранный sidecar.
- `react-hooks/set-state-in-effect` и `no-explicit-any` отключены сознательно (см. `eslint.config.js`); неиспользуемые переменные — с префиксом `_`.
- Prettier: ширина 100, двойные кавычки, trailing commas. Тексты UI — через `src/lib/i18n` (en + ru), не хардкодить.
