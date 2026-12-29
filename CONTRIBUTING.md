# Contributing to Tandem One

> [!NOTE]
> This document was last reviewed on 2026-12-29.

Thanks for wanting to help! Bug reports, ideas and pull requests are all welcome.

## Before you start

- **Bugs and small fixes:** open a pull request straight away, or an issue if you're not sure how to fix it.
- **New features or bigger changes:** open an issue first, so we can agree on the approach before you put time into it.

To run the app you need a SynapseAPI backend. See [Getting started](README.md#getting-started) for the setup and the version it needs.

## Project structure

```
src/
├── components/      UI components (chat window and toolbar, selectors, agent, skill and MCP forms, dialogs)
├── features/auth/   Google OAuth login
├── pages/           Route pages (chat, decisions, login, manage, monitor, my documents, playground, settings, privacy, terms)
├── services/        API clients, one per endpoint (streaming chat over Open Responses, agents, skills, documents, providers, user, admin)
├── utils/           Shared hooks and helpers (spend and usage formatting, decimal input, browser preferences)
└── theme.ts         Light / dark / funky / Atelier / Atelier Dark / system theme handling
```

## Making a change

1. Fork the repository and create a branch off `main`.
2. Make your change, keeping it focused on one thing.
3. Run the checks:

   ```sh
   npm run lint
   npm run build
   ```

   There is no automated test suite, so also try your change in the browser (see below).
4. Open a pull request against `main`. Say what changed and why, and add a screenshot for anything visible.

## Checking your change

Tandem One is built for phones first, so please check every visible change:

- **On a phone-sized screen.** Your browser's device toolbar is fine. The page should work without zooming or scrolling sideways, and still look right on a wide screen.
- **In every theme:** light, dark, funky, Atelier and Atelier Dark. The Atelier themes restyle a lot (fonts, square corners, a colour per navigation section), so they're where layouts most often break.
- **As an admin and as a regular user**, if the change touches anything that depends on admin rights or other access.

If your change needs a newer SynapseAPI version than the README lists, say so in the pull request and update the README.

## Commit messages

Start with one sentence saying what a user notices, written as a statement rather than a command:

```
Usage statistics shows how much audio you transcribed.
```

If more needs saying, leave a blank line and add short bullets with the details: what changed behind the scenes, edge cases, required backend versions.

## Screenshots

Screenshots in `images/` are phone-sized (1320 × 2868). When you add or replace one:

- Cover names, email addresses and anything else personal with a solid bar. Blurring or pixelating can sometimes be undone.
- Update the README if the screenshot shows a new or changed feature.

## Releasing

For maintainers. `build.sh` bumps the version in `VERSION`, builds the image and pushes it to your registry:

```sh
REGISTRY=your-registry.example.com:5000 ./build.sh          # patch bump (default)
REGISTRY=your-registry.example.com:5000 ./build.sh minor    # or: major
```

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
