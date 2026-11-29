# dsh-comfyui 0.4.0 release decisions (executed)

**Time**: around 2026-09-02 02:00
**Status**: code and checklist done; npm publish left to the user

## Background

The user worried that shipping the 0.1.2-API-migration plugin build to users on the old host (0.1.1-rc.2) would fail dsh startup entirely (fail-loud; plugins are not isolated). After diagnostics confirmed the incompatibility runs both ways, the user decided: raise the safety bar + state the version range explicitly + leave beta.

## Changes executed (D:\dsh-comfyui, all uncommitted at the time)

1. `package.json`: removed `optional: true` for dsh-settings from `peerDependenciesMeta` → the peer is now required. **This is the key step**: the dshmarket compatibility pre-check (compatibility.ts) downgrades optional peers to no-risk silence; removing it makes installs on old hosts raise a `soft-incompatible` risk banner + one-click rollback.
2. `package.json` peer range `@deepseek-ai/dsh-settings: ^0.1.2-alpha.4` (keeping the alpha tag, covering future 0.1.x finals).
3. Version `0.3.0-beta.6` → `0.4.0` (the user said "0.40"; written as 0.4.0 per semver convention, with the literal 0.40.0 noted as possible).
4. README.md / README.en.md: one explicit requirement line under the badges — >= 0.1.2-alpha.4, old dsh stays on the 0.3.x line.
5. `pnpm typecheck` passes on both tsconfigs; release via `npm publish` (prepack builds automatically).

## Release discipline

- The old 0.3.x line stays on npm, not pulled, for old-host users.
- Never force past the dshmarket release-age cooldown (RELEASE_TOO_FRESH); let the canary window filter naturally.
- No dual-version compatibility shims (host 0.1.x prereleases promise no compatibility; version pairing is an ecosystem convention).