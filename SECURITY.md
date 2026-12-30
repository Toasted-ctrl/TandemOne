# Security policy

> [!NOTE]
> This document was last reviewed on 2026-12-29.

## Supported versions

Only the latest version on the `main` branch gets security fixes. If you run your own copy, update to it before reporting a problem.

## Reporting a vulnerability

Please don't report security problems in a public issue, pull request or discussion: that tells everyone about the problem before it's fixed.

Instead, report it privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Only you and the maintainer can see the report.

Please include:

- what is affected, such as a page, a feature or a request to the API
- how to reproduce it, step by step
- what an attacker could do with it
- the version you tested, shown at the bottom of the navigation menu

## What happens next

You'll get a reply as soon as possible, once the report has been looked at. If the problem is confirmed, it's fixed and released first, and then disclosed in a security advisory. You'll be credited in the advisory unless you'd rather not be.

## Scope

This policy covers the Tandem One web app in this repository. Problems in the backend belong to [SynapseAPI](https://github.com/Toasted-ctrl/SynapseAPI); please report those there.

These are known and not vulnerabilities:

- **The API key in the browser.** `VITE_API_KEY` is served to every visitor by design. It identifies the app and is not a secret; access is controlled by the Google login session. See the note under [Environment variables](README.md#environment-variables).
- **Hiding admin pages.** The Manage and Monitor pages are hidden from users who aren't admins, but that is only for convenience: the API checks admin rights on every request. A way to see an admin page is only a problem if it also shows or changes data you shouldn't have access to.
