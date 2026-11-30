# Contributing

- Commits follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): description`.
- One focused change per commit, with its tests in the same commit.
- Run `pnpm verify` (lint, typecheck and unit tests) before committing.
- Never commit a password, a secret or an `.env` file.
- A new assumption gets a row in [docs/assumptions.md](docs/assumptions.md) in the same commit.
