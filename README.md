# Express Jobs

A job portal for roles across India: engineering, AI and data, product and design, marketing and sales, consulting and ops, and finance.

- **Job board** with filters for track, city, work mode, experience, notice period and posting date, plus a quick-view panel for each listing.
- **Resume check**: scores a resume against a listing the way an applicant tracking system would, entirely in the browser. Nothing is uploaded.
- **Use with AI**: an MCP server at `/api/mcp`, so Claude, ChatGPT, Cursor and other MCP clients can search listings, score a resume and prepare for interviews.

The listings live in `src/data` as typed sample data; there is no database yet.

## Getting started

Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Run the unit tests (Vitest) |
| `npm run typecheck` | Type-check with TypeScript |

## Project layout

```
src/
  app/            Routes (Next.js App Router): home, /jobs, /ats-scanner, /mcp, /api/mcp
  components/     UI, grouped by area: home, jobs, ats, mcp, layout, ui
  data/           Listings, tracks, cities and the skills taxonomy
  lib/            Search and filters, the ATS engine, resume parsing, hiring patterns,
                  interview prep and the MCP server
  types/          Shared types
tests/            Vitest suites for the engines and the MCP server
```

## MCP server

`POST /api/mcp` speaks MCP over streamable HTTP (JSON-RPC 2.0). It is read-only and needs no key. Tools:

| Tool | Purpose |
| --- | --- |
| `search_jobs` | Search listings by text, track, city, work mode, experience, notice and posting date |
| `get_job` | Full details of one listing |
| `check_resume_fit` | Score a resume against a listing or a pasted job description |
| `interview_prep` | Interview rounds, what each tests, practice questions and skills to revise |
| `hiring_patterns` | Postings over the last 30 days by week, track and city |

To try it with Claude Code:

```bash
claude mcp add --transport http express-jobs http://localhost:3000/api/mcp
```

## Stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react, pdf.js and mammoth for reading resumes, Vitest.
