# С чего начать

В архиве только документация проекта и окружение разработки (dev container). Кода нет — его пишем по плану этапа 0, когда окружение готово.

## 1. Развернуть и открыть в контейнере

```bash
unzip scada-lab-docs.zip && cd scada-lab
git init && git add . && git commit -m "docs: project concept, stage 0 plan and dev container"
code .
```

На Mac должны быть запущены OrbStack и установлено расширение VS Code **Dev Containers**. Дальше: `Cmd+Shift+P` → **Dev Containers: Reopen in Container**. Подробности, порты и решение проблем — `docs/dev-environment.md`.

## 2. Проверить окружение

В терминале VS Code (он уже внутри контейнера):

```bash
dotnet --version   # 10.0.x
node --version     # v22.x
ng version
mbpoll -V
docker ps          # работает, если запущен OrbStack
claude             # вход в Claude Code
```

## 3. Что где лежит

| Путь | Что это |
| --- | --- |
| `.devcontainer/` | Окружение: .NET 10, Node 22, Angular CLI, Docker CLI, mbpoll, tshark, Claude Code |
| `CLAUDE.md` | Контекст для Claude Code: про тебя, цели, стек, правила архитектуры, как с тобой работать |
| `docs/concept/` | Пять вкладок документа концепции (концепция, единый язык, план изучения, референсы HMI, сбор материалов) |
| `docs/plan/stage-0.md` | План ходячего скелета по неделям |
| `docs/decisions/` | ADR: 2 черновика для этапа 0, 8 принятых решений |
| `docs/dev-environment.md` | Всё про dev container |
| `docs/architecture-notes.md`, `docs/frontend-architecture.md` | Realtime, BFF, безопасность, обёртки библиотек, мнемосхема, таблица тегов |
| `docs/modbus-map.md`, `docs/deployment.md` | Карта регистров; варианты хостинга |
| `docs/research/` | Папки под сбор материалов с шаблонами; скриншоты Ignition |
| `docs/assets/hmi-mnemonic-demo.html` | Демо мнемосхемы — открыть в браузере |
| `.claude/commands/` | `/next-step`, `/research <тема>`, `/adr <решение>` |

## 4. Первая сессия с Claude Code

> Прочитай CLAUDE.md и docs/dev-environment.md. Проверь, что окружение работает (все команды из раздела «Проверить»), и помоги разобраться, если что-то не так.

Потом — сбор материалов (`/research modbus`) и первый шаг этапа 0 (`/next-step`).

## 5. Что учесть

- Dev container собран по документации Dev Containers и Claude Code, но на реальной машине я его не запускал — если сборка упадёт, пришли лог.
- Источники в `docs/concept/05-research-collection.md` перечислены по памяти — перепроверяй при сборе.
- Онлайн-версия документа концепции: https://claude.ai/artifact/Se7wwALFpud4VtBA5kEEji. Дальше источником истины лучше сделать репозиторий.
