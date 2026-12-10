# PaySplit tool choices

| Tool | Why it fits PaySplit |
| --- | --- |
| Next.js App Router, React, and TypeScript | Serve protected pages and same-origin API routes in one application. React owns interaction state and TypeScript helps keep data contracts consistent. |
| Axios and TanStack Query | Axios centralizes calls to the hosted sandbox. TanStack Query caches filtered lists and destination options and invalidates related data after mutations. |
| React Hook Form and Zod | Keep drafts and feedback close to the inputs. Shared schemas enforce allocation constraints at server write boundaries. |
| Tailwind CSS and CSS Modules | Tailwind provides shared design tokens and layout utilities. CSS Modules handle styles specific to components such as dialogs and backdrops. |
| Vitest, Playwright, and ESLint | Vitest covers validation, money precision, and auth behavior. Playwright exercises browser journeys with repeatable responses. ESLint checks source code. |
| Talent Nation hosted sandbox | The supplied API owns identity checks, transactions, and confirmed balances. The supplied admin portal enables eligible sandbox pay-in tests. |
| GitHub and Vercel | GitHub provides a reviewable repository. Vercel hosts the frontend and its same-origin API handlers. |

Fixed allocations use integer kobo. The server checks combined allocations
against the known salary baseline. Without a baseline, it still enforces the
total percentage cap and explains that the overall budget cannot be estimated.
The hosted API remains authoritative for concurrent changes and execution.

The frontend supports CSV statements and per-transaction CSV exports. Manual
Run Now, dedicated split execution history, and PDF statements remain PRD
follow-up items.
