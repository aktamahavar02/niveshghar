# NiveshGhar

**Property intelligence for smarter real-estate decisions.**

NiveshGhar is a real-estate discovery and due-diligence platform, initially focused on Ahmedabad. It helps buyers and investors find nearby properties and evaluate them using verified project, developer, sales, legal, and RERA information—not just listing advertisements.

> **Know the project. Check the facts. Invest with confidence.**

## What NiveshGhar aims to solve

Property information is usually fragmented across listing portals, government records, developer websites, brochures, and offline agents. NiveshGhar brings that information into one structured property profile so users can answer questions such as:

- Which residential projects are available near me?
- Is the project registered with RERA?
- Who is the developer, and what is their delivery history?
- How many units are registered, booked, sold, or available?
- Are there complaints, legal cases, delays, or other warning signs?
- How has the project's price changed over time?
- What schools, hospitals, roads, transit options, and essential services are nearby?

## Planned features

### Property discovery

- Map-based and location-based property search
- Filters for budget, configuration, possession date, project status, and amenities
- Nearby projects based on the user's current or selected location
- Project comparison and saved properties

### RERA intelligence

- RERA registration and project status
- Promoter and developer details
- Approved plans, timelines, and declared inventory
- Unit, booking, and sales information when available
- Complaints, orders, legal cases, and project updates
- Source links and last-updated timestamps for traceability

### Decision support

- Developer track record
- Project risk flags and a transparent confidence score
- Price history and locality-level comparisons
- Construction and possession progress
- Downloadable property due-diligence reports

## Tech stack

| Area                    | Technology          |
| ----------------------- | ------------------- |
| Web                     | Next.js             |
| Mobile                  | React Native (bare) |
| API server              | Express on Node.js  |
| End-to-end API          | tRPC                |
| Authentication          | Better Auth         |
| Database                | PostgreSQL          |
| ORM                     | Drizzle ORM         |
| Database provider/setup | Prisma Postgres     |
| Monorepo                | Turborepo           |
| Package manager         | pnpm                |
| Deployment              | Vercel              |

The project was bootstrapped with [Better-T-Stack](https://better-t-stack.dev/).

## Getting started

### Prerequisites

- Node.js 20 or newer
- pnpm
- PostgreSQL or a Prisma Postgres database

Enable pnpm through Corepack if it is not already installed:

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

### Installation

```bash
git clone https://github.com/aktamahavar02/niveshghar.git
cd niveshghar
pnpm install
```

### Environment variables

Copy each provided example environment file and fill in the required values. At minimum, configure the database connection and authentication secrets.

```bash
cp .env.example .env
```

The exact location of environment files may differ by app or package. Check the generated `.env.example` files before starting the workspace.

Never commit `.env` files or production credentials.

### Database setup

Run the database scripts defined in the root `package.json`. A typical local setup is:

```bash
pnpm db:push
pnpm db:studio
```

Use `pnpm run` to see the authoritative list of scripts generated for this repository.

### Run locally

Start all development applications from the repository root:

```bash
pnpm dev
```

To run a single workspace, use its filtered script, for example:

```bash
pnpm --filter web dev
pnpm --filter server dev
```

Workspace names can be confirmed in the individual `package.json` files.

## Project structure

The generated monorepo separates deployable apps from shared packages:

```text
niveshghar/
├── apps/
│   ├── web/          # Next.js application
│   ├── native/       # React Native application
│   └── server/       # Express API server
├── packages/         # Shared API, database, auth, and configuration code
├── turbo.json        # Turborepo task configuration
├── pnpm-workspace.yaml
└── package.json
```

Treat the generated repository as the source of truth if its folder names differ from this overview.

## Useful commands

| Command          | Purpose                                  |
| ---------------- | ---------------------------------------- |
| `pnpm dev`       | Start the development workspace          |
| `pnpm build`     | Build all apps and packages              |
| `pnpm check`     | Run configured code and type checks      |
| `pnpm db:push`   | Apply the Drizzle schema to the database |
| `pnpm db:studio` | Open the database management UI          |

## Initial domain model

A practical first version can start with these entities:

- `users` and `saved_properties`
- `developers`
- `projects`
- `project_locations`
- `rera_registrations`
- `project_units` and `inventory_snapshots`
- `legal_cases` and `rera_orders`
- `construction_updates`
- `price_snapshots`
- `amenities` and `nearby_places`
- `data_sources` and `source_sync_runs`

Every imported fact should retain its source URL, retrieval time, and effective date. This is essential for auditability because RERA and project data can change.

## Product roadmap

### Phase 1 — Ahmedabad MVP

- Search projects by name and locality
- Map-based discovery
- Project and developer profiles
- Gujarat RERA data ingestion
- Source-backed project facts
- Save and compare projects

### Phase 2 — Property intelligence

- Developer delivery history
- Legal and complaint tracking
- Inventory and price snapshots
- Construction progress
- Explainable project risk indicators
- Due-diligence reports

### Phase 3 — Expansion

- Gandhinagar and major Gujarat cities
- Alerts for price, inventory, and RERA changes
- Broader public-record integrations
- Verified owner, broker, and developer workflows

## Data and legal considerations

NiveshGhar should clearly distinguish between official records, third-party information, user submissions, and inferred insights. Before collecting or republishing data:

- Review the applicable RERA portal's terms and access restrictions.
- Prefer official APIs, public datasets, or permitted exports over fragile scraping.
- Preserve citations and timestamps for every material claim.
- Avoid presenting estimates as verified government facts.
- Provide correction and dispute mechanisms for developers and users.
- Review privacy, data-protection, mapping, and real-estate advertising requirements before production launch.

NiveshGhar is intended to support research and due diligence. It should not claim to replace legal, financial, or property-title advice.

## Deployment

The web and server targets are configured for Vercel by the selected Better-T-Stack options. Before deployment:

1. Provision the production PostgreSQL database.
2. Configure production environment variables in Vercel.
3. Apply the production database schema.
4. Configure trusted authentication origins and callback URLs.
5. Build and test the complete monorepo.

```bash
pnpm build
```

## Project Maintainer

**Current Maintainer:** Akta Mahavar

This project is currently maintained and actively developed by Akta Mahavar. The original project history and contributor credits are preserved to acknowledge previous contributions.

## Contributing

1. Create a branch from the main development branch.
2. Keep changes focused and add tests where appropriate.
3. Run the repository's checks before opening a pull request.
4. Document database and environment-variable changes in the PR.

## License

This project is private and proprietary unless a license is added to the repository.

```mermaid
pie title July 2026 Time Allocation
    "Feature Development" : 48
    "Bug Fixes & Stability" : 27
    "Integrations & APIs" : 15
    "Planning & Technical Leadership" : 5
    "Code Reviews & Collaboration" : 5
```
