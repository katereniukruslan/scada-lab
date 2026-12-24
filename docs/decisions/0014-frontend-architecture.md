# 0014. Frontend architecture: typed folders, domains in core, enforced boundaries

- Status: Superseded by [ADR-0041](0041-frontend-architecture.md)
- Date: 2026-12-12

Folders by role (`core`, `layout`, `ui`, `pattern`, `feature`) with imports in one direction, checked by lint. Domains lived in `core/`; since ADR-0027 they have their own layer.

The full text, with options, measurements and deviations, is in git: `git show 6172ba6:docs/decisions/0014-frontend-architecture.md`.
