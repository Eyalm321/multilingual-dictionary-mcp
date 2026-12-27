# Changelog

## 0.4.1

Patch release: no tool or API changes, same data bundle, same Node support.

### Data bundle
- **New download address.** The bundle is now served from `https://cdn.eyalmizrachi.com`. The files are the same, so a complete local cache is kept and nothing is downloaded again. `MDM_CDN_BASE` still overrides it.

### Maintenance
- `better-sqlite3` 13.0.3 → 13.2.0 (#26).
- `cross-spawn` 7.1.2 in the lockfile (#27), `vite` 8.3.8 for the tests (#24). The local store is now also tested with real SQLite files (#29).
- The offline data pipeline moves from `better-sqlite3` 11.10.0 to 13.2.0, which has no install script, so `semver` and the rest of the install-time packages are gone from its lockfile. It now needs Node 22 or later. The published package does not include the pipeline.

## 0.4.0 (2026-11-22)

### Changed
- Requires Node 22 or later (`engines.node >=22`); Node 20 reached end of life in April 2026. CI tests Node 22 and 24; the publish workflow's build and GitHub Packages jobs run on Node 22 (the npm job stays on Node 24 for trusted publishing). `@types/node` follows the lowest supported major (^22).
- `better-sqlite3` 11.10.0 → 13.0.3. 13 is built on N-API and ships prebuilt binaries for Linux (glibc and musl), macOS and Windows on x64 and arm64, with no install script, so `npx` no longer needs install-script approval or a compiler to load it (#20).

### Maintenance
- `typescript` → 7.0.2 and `vitest` → 5.1.0 (dev only) (#17, #20).
- Dependabot opens one weekly PR for npm majors and one for all action bumps (#18, #19). Checkouts in CI no longer persist credentials (#15).
- The offline data pipeline pins `fast-xml-parser` 5.12.0 and `fast-xml-builder` 1.3.1 (#21). The published package does not include it.

## 0.3.7 (2026-11-16)

### Security
- `hono` 4.13.14 → 4.13.16 and `@hono/node-server` 1.19.17 → 2.1.6. Both come in through `@modelcontextprotocol/sdk`, whose declared range for `@hono/node-server` (`^1.19.9 || ^2.0.5`) includes 2.x, so the 1.19.17 override is removed. This clears the remaining moderate advisories in the SDK's HTTP transport (which this stdio server never loads anyway). `npm audit --omit=dev` now reports 0 vulnerabilities.

## 0.3.6 (2026-11-15)

Fixes the data download for new installs (#1). Patch release: no tool or API changes, same Node support.

### Data bundle
- **New default data host.** The old one is gone, so new installs failed. The bundle is now served from `https://s3.casthook.dev/dict-data`. `MDM_CDN_BASE` still overrides it (#5).
- **Pinned hashes.** The sha256 and size of every data file ship in the package (`src/data/pinned.ts`). The host's manifest is no longer trusted for them: a manifest or file that doesn't match the pins is refused before anything is written (#3).
- **Cache kept.** A complete local cache that matches the pins is used without contacting the host. A failed or refused download never replaces a valid cached file (#3).
- **Clearer errors.** An unreachable host, an HTTP error or a refused file reports the URL, `MDM_CDN_BASE` and the README's "Building the data bundle yourself" section, instead of a bare `fetch failed` (#3).

### Maintenance
- `@modelcontextprotocol/sdk` 1.29.0 → 1.32.2 and `zod` → 4.6.7. `npm audit` is down to 0 critical and 0 high; the remaining moderates are in the SDK's HTTP transport, which this stdio server never loads (#2).
- Dependabot added, with a 14-day cooldown (#2).
- npm publishing uses trusted publishing (OIDC), and all workflow actions are pinned to commit SHAs (#4).

## 0.3.5 and earlier

See the [GitHub releases](https://github.com/Eyalm321/multilingual-dictionary-mcp/releases).
