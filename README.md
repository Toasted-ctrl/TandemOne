# Tandem One

A web-based AI chat frontend for [SynapseAPI](https://github.com/Toasted-ctrl/SynapseAPI). Chat with models from multiple providers or with your own agents, give them tools (MCP servers, web search, your files, memories and skills), and manage it all from the browser.

Mobile browsers are the primary target: every page is designed to work well on a phone first and scale up to larger screens.

## Features

- **Multi-provider chat** — stream responses from any configured provider and model, with adjustable sampling (temperature, top-p, top-k). Only the settings the selected model supports are offered. The chat talks to SynapseAPI's Open Responses endpoint (`POST /api/v1/responses`), for models and agents alike. Each message continues from the last reply that finished, so a reply that failed isn't part of what the model sees next. Each reply is labelled with the model that wrote it and its provider (agent replies show just the agent's name). Code blocks are syntax highlighted in colours that follow the theme, and each has a copy button. The chat remembers whether you last used a model or an agent, and which one, showing its name straight away while the lists load (the name is corrected once they arrive).
- **Chat agents** — build your own agents in the Playground's Chat agents tab: a name, an optional description, a system prompt, a model with sampling settings, and a set of tools. Agents can be viewed, edited and deleted later. In the chat, switch between talking to a model directly or to one of your agents; an agent always brings its own model and tools.
- **Decision agents** — also in the Playground: agents on a System One model that answer a fixed set of choice, score and noul questions about a state that callers send, either as a single string or as named fields. Decision agents can be viewed, edited and deleted later.
- **Decisions** — pick one of your decision agents on its own page and fill in the state it asks for. The inputs follow the agent's state definition, so the state always has the shape the agent expects.
- **Tool use** — MCP tools, web search, and search over your own files, memories and skills. MCP servers are available once an admin has given you access to them. Tool calls and their results are shown inline in the conversation and can be expanded to see the details.
- **Web search** — opt-in per conversation; off by default and clearly highlighted when enabled.
- **My documents** — upload files (PDF, DOCX, TXT, MD, CSV) or save text memories to a personal vector store for retrieval.
- **Skills** — write reusable instructions for your models and agents. Skill descriptions are indexed so they can be discovered through vector search, and instructions can be edited in place.
- **Manage (admins only)** — admins get an extra Manage section in the navigation, with five pages:
  - **Models** — choose which models users can pick, in two tabs: Chat completion (for chat and chat agents) and System One (for decision agents). Admins add a model to a provider with its model ID (exactly as the provider expects it) and a human-friendly name, which is what users see, plus its pricing: the price per million input, cache read and output tokens, in USD or EUR. Spend is calculated from these prices. Ollama models aren't priced, so their pricing fields are hidden and their usage costs nothing. Each model shows its prices in the list, or a warning if none are set. Each model has a switch to disable it without removing it (asking for confirmation first, so it can't be flipped by accident), and an edit button that opens a panel to rename it, move it to the other expertise, change its pricing, or delete it after a confirmation. Pick a provider at the top to see and add its models; they're listed alphabetically by name. Disabled providers are marked in the picker, with a note that their models aren't available. As in the Playground, the add panel starts collapsed on small screens.
  - **Providers** — list the configured providers with their base URL and hosting. Admins add a provider (name, base URL, connection type, internal or external, API key required or not, and an optional MAC address). Each provider has a switch to disable it without removing it, which makes all of its models unavailable until it's enabled again; it asks for confirmation first. An edit button opens a panel with the connection type and API key requirement, and lets admins change the base URL, switch OpenAI-compatible providers between the Chat Completions and Responses APIs, or delete the provider after a confirmation. The other fields can't be changed once a provider is added.
  - **API Keys** — set the API key for each provider that needs one. Keys are shared by all users and stored encrypted, so users no longer bring their own. Each provider shows whether it has a key, with the first characters and the expiry date of a configured key. A key is added with an expiry of 30, 90, 180 or 365 days. A configured key has an edit button that opens a panel to rotate it to a new key, which takes over at once, or to deactivate it after a confirmation, so the provider can't be used until a new key is added.
  - **User Spend** — see what's being spent and set each user's monthly spend limit. A card at the top shows the total spend across all users for this or last calendar month (UTC), with the number of tokens used and a breakdown by model: each model's spend, its share of the total, and its input, cache read and output tokens. Below it, look a user up by email address to see their accounts, one for each client they sign in through. Each account is listed with its client name, user ID (shortened on small screens) and a colour-coded client type: web app, CLI or service account. Each account has its own limit: open it to see what it has spent this month (and how much of its limit that is), with the same breakdown by model, and its current limit. Then enter an amount in USD and choose whether the limit is enforced. Users without a configured limit can't spend at all, and a $0 limit has the same effect.
  - **Tools** — list the MCP servers available to agents, alphabetically with their URL, and add new ones (name, transport and URL). Each server has a switch to disable it without removing it (disabled servers are hidden from users and skipped by agents that use them), and an edit button that opens a panel to change its name, transport or URL, or delete it after a confirmation. Streamable HTTP servers are added by their base URL, without `/mcp` at the end. An access button opens a panel listing the users who may use the server, where an admin can revoke access or find a user by email and grant access to each of their accounts (one per client). Admins can use every server and aren't listed.

  The section is hidden from other users, and the API checks admin rights itself.
- **Settings** — view your account details, check your usage, and pick a light, dark, funky, Atelier, Atelier Dark or system theme. Usage statistics shows what you've spent this calendar month (UTC), how many tokens you've used (broken down into input, cache read and output), and whether you have a monthly spend limit. With a limit, you also see how much of it you've used and how much is left. If your limit is $0, the page tells you that spending is disabled and to contact your Administrator.
- **Google login** — authentication via Google OAuth.

<table>
  <tr>
    <th>Chat with an agent</th>
    <th>Chat with tools</th>
    <th>Agent playground</th>
  </tr>
  <tr>
    <td><img src="images/CHAT_AGENT_ONGOING.png" alt="Chat with an agent" width="250"></td>
    <td><img src="images/CHAT_MODEL_TOOL_LIGHTMODE.png" alt="Chat with tools (light mode)" width="250"></td>
    <td><img src="images/PLAYGROUND_CREATE.png" alt="Agent playground" width="250"></td>
  </tr>
  <tr>
    <th>Switching providers mid-chat</th>
    <th>Usage statistics</th>
  </tr>
  <tr>
    <td><img src="images/CHAT_MODEL_PERSISTENCE.png" alt="A chat that switches between models of three providers, each reply labelled with its model and provider, and the last model still recalling the first message" width="250"></td>
    <td><img src="images/SETTINGS_USAGE.png" alt="Usage statistics showing this month's spend with no spend limit, and tokens used broken down into input, cache read and output" width="250"></td>
  </tr>
</table>

## Mobile first

A good experience in mobile browsers comes first. Layouts start from small screens and widen with Tailwind's responsive breakpoints, and long content such as code, links and IDs wraps or scrolls instead of overflowing the screen. When building or changing a page, check it at phone widths before desktop ones. Testing is currently done mainly on an iPhone 17 Pro Max, so smaller phones and Android browsers have had less coverage.

## Tech stack

React 19, TypeScript, Tailwind CSS v4 (with the typography plugin), Vite, React Router. Markdown is rendered with `react-markdown` + `remark-gfm`, with code highlighted by `rehype-highlight`; text is extracted from uploads client-side with `pdfjs-dist` and `mammoth`.

## Getting started

### Prerequisites

- Node.js 22+
- A running SynapseAPI backend, version 0.9.2 or later (for the Open Responses endpoint, and the provider key endpoints under `/admin/provider-keys`), and an API key for it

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

### Releasing

`build.sh` bumps the version in `VERSION`, builds the image and pushes it to your registry:

```sh
REGISTRY=your-registry.example.com:5000 ./build.sh          # patch bump (default)
REGISTRY=your-registry.example.com:5000 ./build.sh minor    # or: major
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

## Project structure

```
src/
├── components/      UI components (chat window and toolbar, selectors, agent, skill and MCP forms, dialogs)
├── features/auth/   Google OAuth login
├── pages/           Route pages (chat, decisions, login, manage, my documents, playground, settings, privacy, terms)
├── services/        API clients, one per endpoint (streaming chat over Open Responses, agents, skills, documents, providers, user, admin)
└── theme.ts         Light / dark / funky / Atelier / Atelier Dark / system theme handling
```
