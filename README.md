# PaySplit

PaySplit is a salary allocation web app. Users verify their identity, configure
wallets and beneficiaries, and create rules that allocate incoming salary.
The supplied Talent Nation sandbox handles verification, balances, and payments.

[Live app](https://paysplit-tn.vercel.app/) · [Demo video (Onboarding flow)](https://drive.google.com/file/d/1Yt9wSgythrkZzDtm7VWXnhVIljHXp4zG/view?usp=drivesdk) · [Tool choices](TOOL-CHOICES.md)

## Run locally

Use Node.js 22 or newer and npm.

```bash
cd client
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The default API points to the
Talent Nation sandbox. To override it, set `PAYSPLIT_API_URL` in
`client/.env.local` to the backend origin. Live signup and recovery need a
test inbox. Use sandbox identities and funds for verification and payroll tests.

## Architecture

Next.js App Router serves public and protected pages. Same-origin route handlers
and server actions use Axios to call the hosted API. Access tokens stay in
HttpOnly cookies. TanStack Query caches interactive reads and invalidates
affected data after writes. React state handles dialogs and drafts. The URL
stores shareable filters and pages. React Hook Form and Zod validate inputs,
and the hosted API owns accepted writes and financial outcomes.

## Verify

Run from `client/`.

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright auth smoke tests use controlled API responses. Sandbox pay-in
verification requires an eligible test account and the supplied admin portal.

## Deploy on Vercel

Set the project root to `client`, choose the Next.js preset, and use
`npm run build`. Set `PAYSPLIT_API_URL` in Preview and Production if you need
to override the default sandbox origin.
