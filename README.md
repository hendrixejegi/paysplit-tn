This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Run the development server from the client directory:

```bash
cd client
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Authentication

The Next.js server proxies authentication to the hosted PaySplit sandbox. Set
`PAYSPLIT_API_URL` in `client/.env.local` to use another backend origin. The
landing page includes signup, email verification, password setup, login, and
password recovery. Live signup and recovery require access to a test inbox.

## Testing

From `client/`, use `npm test` for Vitest unit tests. Install Chromium with
`npx playwright install chromium`, then use `npm run test:e2e` for Playwright
specs in `client/e2e/`. Playwright starts its own development server.

## Next.js resources

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

Set the Vercel project root to `client`, choose the Next.js framework preset,
and use `npm run build`. Set `PAYSPLIT_API_URL` to your intended PaySplit API
origin in both the Preview and Production environments. The app defaults to
the PaySplit development API when this variable is absent.
