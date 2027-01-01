# Tandem One

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-5FA04E?logo=nodedotjs&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
![nginx](https://img.shields.io/badge/nginx-009639?logo=nginx&logoColor=white)
[![SynapseAPI](https://img.shields.io/badge/SynapseAPI-0.9.10%2B-7B3FE4)](https://github.com/Toasted-ctrl/SynapseAPI)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

> [!NOTE]
> This document was last reviewed on 2026-12-29.

A web-based AI chat frontend for [SynapseAPI](https://github.com/Toasted-ctrl/SynapseAPI). Chat with models from multiple providers or with your own agents, give them tools (MCP servers, web search, your files, memories and skills), and manage it all from the browser.

Mobile browsers are the primary target: every page is designed to work well on a phone first and scale up to larger screens.

<table>
  <tr>
    <th>Navigation</th>
    <th>Chat with an agent</th>
    <th>Switching providers mid-chat</th>
  </tr>
  <tr>
    <td><img src="images/NAVBAR.png" alt="The navigation menu in the Funky theme, with pastel colour-coded Inference, Build, Manage and Monitor sections, and Settings and the app and API versions at the bottom" width="250"></td>
    <td><img src="images/CHAT_AGENT_NEW.png" alt="A chat in the Funky theme with a Weekend Planner agent, showing a relaxed Saturday itinerary and the message composer" width="250"></td>
    <td><img src="images/CHAT_MODEL_PERSISTENCE.png" alt="A chat that switches between models of three providers, each reply labelled with its model and provider, and the last model still recalling the first message" width="250"></td>
  </tr>
  <tr>
    <th>Running a decision</th>
    <th>Settings and themes</th>
    <th>Usage statistics</th>
  </tr>
  <tr>
    <td><img src="images/DECISION_AGENT_RESULT.png" alt="A decision agent run on a state, with the answer to its question" width="250"></td>
    <td><img src="images/SETTINGS.png" alt="Settings in the mint-green Funky theme, with pastel cards, chunky outlines, the Light, Dark, Funky and System theme picker, and the Log out button" width="250"></td>
    <td><img src="images/SETTINGS_USAGE.png" alt="Usage statistics in the Dark theme, showing this month's spend split into tokens and transcription, tokens used broken down into input, cache read and output, and the audio transcribed" width="250"></td>
  </tr>
  <tr>
    <th>User privileges (admin)</th>
    <th>Spend (admin)</th>
    <th>Models (admin)</th>
  </tr>
  <tr>
    <td><img src="images/ADMIN_USER_PRIVILEGES_SET.png" alt="The User Privileges page listing a user's accounts, with one opened to show its spend this month and its spend limit" width="250"></td>
    <td><img src="images/ADMIN_MONITOR_SPEND_USER.png" alt="The Spend page in the Dark theme, with the total spend across all users and a demo account's spend this month below it" width="250"></td>
    <td><img src="images/ADMIN_MODELS_EDIT.png" alt="The Models page in the Dark theme, with a model opened to change its name, expertise and pricing" width="250"></td>
  </tr>
</table>

## Features

- **Multi-provider chat** — stream responses from any configured provider and model, with adjustable sampling (temperature, top-p, top-k). Only the settings the selected model supports are offered. The chat talks to SynapseAPI's Open Responses endpoint (`POST /api/v1/responses`), for models and agents alike. Each message continues from the last reply that finished, so a reply that failed isn't part of what the model sees next. Each reply is labelled with the model that wrote it and its provider (agent replies show just the agent's name). Code blocks are syntax highlighted in colours that follow the theme, and each has a copy button. The chat remembers whether you last used a model or an agent, and which one, showing its name straight away while the lists load (the name is corrected once they arrive).
- **Chat agents** — build your own agents in the Playground's Chat agents tab: a name, an optional description, a system prompt, a model with sampling settings, and a set of tools. Agents can be viewed, edited and deleted later. In the chat, switch between talking to a model directly or to one of your agents; an agent always brings its own model and tools.
- **Decision agents** — also in the Playground: agents on a System One model that answer a fixed set of choice, score and noul questions about a state that callers send, either as a single string or as named fields. Decision agents can be viewed, edited and deleted later.
- **Decisions** — pick one of your decision agents on its own page and fill in the state it asks for. The inputs follow the agent's state definition, so the state always has the shape the agent expects.
- **Tool use** — MCP tools, web search, and search over your own files, memories and skills. MCP servers are available once an admin has given you access to them. Tool calls and their results are shown inline in the conversation and can be expanded to see the details.
- **Web search** — opt-in per conversation; off by default and clearly highlighted when enabled.
- **Voice input** — users with transcription access get a microphone button in the chat input. Hold it to speak and let go to have the recording transcribed; the text is added after whatever is already typed, so it can be checked and edited before sending. Sliding away from the button before letting go, or pressing Escape, discards the recording, and a recording stops by itself after five minutes. Recordings are sent to OpenAI for transcription, as the Privacy Policy explains.
- **My documents** — upload files (PDF, DOCX, TXT, MD, CSV) or save text memories to a personal vector store for retrieval.
- **Skills** — write reusable instructions for your models and agents. Skill descriptions are indexed so they can be discovered through vector search, and instructions can be edited in place.
- **Navigation** — a menu opened from the top left groups the pages into Inference (Chat and Decisions) and Build (Playground and My Documents), with Settings and the app and API versions at the bottom. Admins also see Manage and Monitor. Each navigation section has its own colour.
- **Manage and Monitor (admins only)** — admins get two extra sections in the navigation. Manage, for changing things, has five pages:
  - **Models** — choose which models users can pick, in two tabs: Chat completion (for chat and chat agents) and System One (for decision agents). Admins add a model to a provider with its model ID (exactly as the provider expects it) and a human-friendly name, which is what users see, plus its pricing: the price per million input, cache read and output tokens, in USD or EUR. Spend is calculated from these prices. Ollama models aren't priced, so their pricing fields are hidden and their usage costs nothing. Each model shows its prices in the list, or a warning if none are set. Each model has a switch to disable it without removing it (asking for confirmation first, so it can't be flipped by accident), and an edit button that opens a panel to rename it, move it to the other expertise, change its pricing, or delete it after a confirmation. Pick a provider at the top to see and add its models; they're listed alphabetically by name. Disabled providers are marked in the picker, with a note that their models aren't available. As in the Playground, the add panel starts collapsed on small screens.
  - **Providers** — list the configured providers with their base URL and hosting. Admins add a provider (name, base URL, connection type, internal or external, API key required or not, and an optional MAC address). Each provider has a switch to disable it without removing it, which makes all of its models unavailable until it's enabled again; it asks for confirmation first. An edit button opens a panel with the connection type and API key requirement, and lets admins change the base URL, switch OpenAI-compatible providers between the Chat Completions and Responses APIs, or delete the provider after a confirmation. The other fields can't be changed once a provider is added.
  - **API Keys** — set the API key for each provider that needs one. Keys are shared by all users and stored encrypted, so users no longer bring their own. Each provider shows whether it has a key, with the first characters and the expiry date of a configured key. A key is added with an expiry of 30, 90, 180 or 365 days. A configured key has an edit button that opens a panel to rotate it to a new key, which takes over at once, or to deactivate it after a confirmation, so the provider can't be used until a new key is added.
  - **Tools** — list the MCP servers available to agents, alphabetically with their URL, and add new ones (name, transport and URL). Each server has a switch to disable it without removing it (disabled servers are hidden from users and skipped by agents that use them), and an edit button that opens a panel to change its name, transport or URL, or delete it after a confirmation. Streamable HTTP servers are added by their base URL, without `/mcp` at the end. An access button opens a panel listing the users who may use the server, where an admin can revoke access or find a user by email and grant access to each of their accounts (one per client). Admins can use every server and aren't listed.
  - **User Privileges** — change what each user may do. Look a user up by email address to see their accounts, one for each client they sign in through. Each account is listed with its client name, user ID (shortened on small screens) and a colour-coded client type: web app, CLI or service account. Each account has its own settings, and each section saves on its own. Open an account to set its monthly spend limit: it shows what the account has spent this month (and how much of its limit that is) and its current limit; enter an amount in USD and choose whether the limit is enforced. Users without a configured limit can't spend at all, and a $0 limit has the same effect. Below it, a switch enables or disables transcription for the account, which gives it voice input; the change saves once confirmed. Transcription is disabled until an admin enables it, and what it costs counts towards the spend limit. A link opens the same account on the Spend page.

  Monitor, for looking without changing anything, has one page:
  - **Spend** — see what's being spent. A switch at the top picks this or last calendar month (UTC) for the whole page. A card shows the total spend across all users for that month, with the number of tokens used and a breakdown by model: each model's spend, its share of the total, and its input, cache read and output tokens. Below it, look a user up by email address and open one of their accounts to see what it spent that month, with the same breakdown by model, and its current limit. Switching months updates the total and the open account together. A link opens the same account on the User Privileges page to change the limit.

  Both sections are hidden from other users, and the API checks admin rights itself.
- **Themes** — choose **Light** for periwinkle paper and fruit-sweet accents, **Dark** for the same editorial styling on midnight-periwinkle surfaces, or **System** to follow your device's light or dark preference. **Funky** keeps the mint-green canvas but adds pastel colour washes, lilac cards, aubergine outlines, chunky offset shadows and candy-bright pink, violet and orange accents. Every theme uses the same square geometry, Inter body text, JetBrains Mono controls and a different colour for each navigation section.
- **Settings** — pick a theme, log out, and open two pages:
  - **Personal** — your name and user ID, with a button to copy the ID (others need it to share an agent with you). Under Access it shows whether you may use audio transcription; if not, ask an admin.
  - **Usage statistics** — what you've spent this calendar month (UTC), how many tokens you've used (broken down into input, cache read and output), and whether you have a monthly spend limit. If you can transcribe, spend is split into tokens and transcription, and the page shows how much audio you've transcribed. With a limit, you also see how much of it you've used and how much is left. If your limit is $0, the page tells you that spending is disabled and to contact your Administrator.
- **Google login** — authentication via Google OAuth. Logging out from Settings ends the session on the server too, not only in the browser.

## Mobile first

A good experience in mobile browsers comes first. Layouts start from small screens and widen with Tailwind's responsive breakpoints, and long content such as code, links and IDs wraps or scrolls instead of overflowing the screen. When building or changing a page, check it at phone widths before desktop ones. Testing is currently done mainly on an iPhone 17 Pro Max, so smaller phones and Android browsers have had less coverage.

## Tech stack

React 19, TypeScript, Tailwind CSS v4 (with the typography plugin), Vite, React Router. Markdown is rendered with `react-markdown` + `remark-gfm`, with code highlighted by `rehype-highlight`; text is extracted from uploads client-side with `pdfjs-dist` and `mammoth`.

## Getting started

### Prerequisites

- Node.js 22+
- A running SynapseAPI backend, version 0.9.10 or later (0.9.10 merges the User Privileges endpoints into one `GET` and `PATCH` on `/admin/users/{user_id}/privileges`, 0.9.9 adds logout, 0.9.7 adds the User Privileges endpoints for spend limits and transcription access, 0.9.5 the transcription endpoint behind voice input, and 0.9.4 the spend and transcription figures), and an API key for it

### Development

Copy `.env.example` to `.env` in the project root and fill in your values:

```sh
VITE_API_KEY=your-api-key
VITE_API_BASE_URL=http://localhost:8000
```

Then:

```sh
npm install
npm run dev
```

The dev server starts at `http://localhost:5173`.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

## Docker

The app ships as an nginx-based container. The build bakes in placeholders, and `entrypoint.sh` replaces them with the real values when the container starts, so one image works in every environment.

```sh
docker build -t aife .
docker run -p 8080:80 \
  -e VITE_API_KEY=your-api-key \
  -e VITE_API_BASE_URL=https://your-api-host.example.com \
  aife
```

## Environment variables

| Variable | Description |
|---|---|
| `VITE_API_KEY` | SynapseAPI key, sent with every backend request |
| `VITE_API_BASE_URL` | Base URL of the SynapseAPI backend (e.g. `https://your-api-host.example.com`) |
| `VITE_PROJECT_NAME` | Optional. Project name used in the privacy policy and terms; defaults to "Tandem One & SynapseAPI" |
| `VITE_OPERATOR_NAME` | Optional. Who runs the service, shown in the privacy policy; defaults to "an individual" |
| `VITE_CONTACT_EMAIL` | Optional. Contact address shown in the privacy policy; without it, users are told to contact their administrator |

> **Note:** all of these values are served to the browser, and the legal pages can be read without signing in. The API key is therefore visible to anyone who can load the app. Treat it as an application identifier, not a secret; user access is controlled by the Google login session.
