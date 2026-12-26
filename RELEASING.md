# Releasing unofont

The release flow follows x18n: bumpp bumps versions locally, a pushed `v*` tag triggers the GitHub Release workflow, and the reusable `sxzz/workflows` release workflow publishes every workspace package to npm with OIDC provenance.

## Before the first publish

- Create the GitHub repository `0froq/unofont` and push `main` with this repository's tags.
- In the npm `unofont` organization, add a **Trusted Publisher** for every published package (`unofont`, `@unofont/core`, `@unofont/config`, `@unofont/cli`, `@unofont/vite`, and the sixteen `@unofont/preset-*` packages). Point each package at repository `0froq/unofont`, workflow `release.yml`.
- Check that the workflow can install the `wasm32-unknown-unknown` Rust target. The release job runs `rustup target add wasm32-unknown-unknown && pnpm build` before publishing.

## Release steps

1. Ensure `main` is clean and green: `pnpm typecheck`, `pnpm test`, `pnpm docs:build`.
2. Generate the release notes for the version:
   ```bash
   pnpm release:notes 0.0.1
   ```
   `changelogithub` writes `.github/release-notes/v0.0.1.md` from commits since the previous tag, opens your editor for a final pass, and the workflow appends contributor thanks on tag push.
3. Commit the notes.
4. Bump every package version:
   ```bash
   pnpm release
   ```
   This uses `bumpp` with `bump.config.ts` to update `package.json` and every `packages-*/*/package.json`. Commit the bump, then push the commit and the `v0.0.1` tag.
5. The tag push runs `.github/workflows/release.yml`:
   - `gate` fails while any open issue labeled `release-gate` has unchecked task items.
   - `notes` writes a GitHub release from `.github/release-notes/<tag>.md` or `changelogithub`, then adds Thanks and New contributors sections with `scripts/release-thanks.mjs`.
   - `release` builds the WASM core and every package, then runs `pnpm -r publish --access public --no-git-checks` through `sxzz/workflows`. GitHub OIDC provides provenance; no npm token secret is needed.

## Notes

- The root package is private and only tracks the shared version. `docs/` is private and never published. `vendor/ui` is not part of the published workspace.
- If a publish fails after some packages went out, fix the cause, bump the patch version, and tag again. Avoid re-tagging an existing version that npm already accepted.
