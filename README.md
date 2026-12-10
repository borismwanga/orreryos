# ORRERY OS — V1

One identity across several environments: Linux desktop, macOS, Windows 11, a browser homepage, a home-server
control console, and iOS / iPadOS / watchOS. The look comes from spacecraft computers and engineering workstations.

**Status:** Phase 1 (identity & tokens). See [`PROJECT_STATUS.md`](PROJECT_STATUS.md).

```
design-system/   tokens (single source of truth) + generator → css, json, go, linux configs
platforms/linux/ the Debian desktop ("orrery-rice"): templates in src/, rendered palettes in dist/
applications/    control-center: NOMAD Control Center (Go + Fyne)
references/      reference images (REF-xxx)
docs/            discovery, design system, architecture & decisions, roadmap
```

Regenerate everything after editing tokens:

```bash
node design-system/build/build.mjs          # write
node design-system/build/build.mjs --check  # fail if anything is stale
```

| Start here | |
|---|---|
| [`design-system/README.md`](design-system/README.md) | Tokens, palettes, panel grammar, host codes |
| [`docs/design-system/previews/palette-study-v1.html`](docs/design-system/previews/palette-study-v1.html) | Every surface in palettes A/B/C |
| [`docs/architecture/decisions.md`](docs/architecture/decisions.md) | Accepted decisions |
| [`docs/roadmap/roadmap.md`](docs/roadmap/roadmap.md) | Phased plan |
| [`docs/discovery/inventory.md`](docs/discovery/inventory.md) | What existed before V1 work started |
