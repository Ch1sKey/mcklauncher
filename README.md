# MCKLauncher / Modrinth App Monorepo

Desktop Minecraft launcher built with Tauri and Vue 3.

## Apps

| App | Description |
| --- | --- |
| `apps/app` | Tauri desktop shell |
| `apps/app-frontend` | Launcher UI (Vue 3) |
| `apps/app-playground` | UI testing playground |
| `apps/daedalus_client` | Daedalus client |

## Development

```bash
pnpm install
cp packages/app-lib/.env.example packages/app-lib/.env   # if present; see app-lib docs
pnpm app:dev
```

### Pre-PR checks

```bash
pnpm prepr:app    # app frontend
pnpm prepr:lib    # shared packages
pnpm prepr        # everything
```

## Shared packages

See [CLAUDE.md](CLAUDE.md) for the full package list and conventions.
