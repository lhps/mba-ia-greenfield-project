This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Client address behind proxies (`TRUSTED_PROXY_HOPS`)

The BFF forwards the browser's address upstream (`X-Forwarded-For`) so the API can key
anonymous view dedup and per-client rate limits on it. Next.js (16.x) only fills
`X-Forwarded-For` from the socket when the header is **absent**, and gives Route Handlers no
other access to the socket address — so a handler cannot tell Next's value from one the
browser forged.

`TRUSTED_PROXY_HOPS` (server env, default `0`) says how many reverse proxies in front of Next
append the address they saw to `X-Forwarded-For`:

- `0` (schema default, used when Next runs with no proxy in front) — every incoming
  `X-Forwarded-For` is treated as forged and **no client address is forwarded**. The API then sees the Next
  server's address for every visitor: anonymous views from different people with the same
  User-Agent dedupe together, and auth rate limits are shared by all clients.
- `N > 0` — the client is the `N`-th entry from the right; anything left of it is ignored.

**Production must run Next behind a reverse proxy that appends (or overwrites) the real
client address in `X-Forwarded-For`, with `TRUSTED_PROXY_HOPS` set to the number of such
proxies** (usually `1`). Never set it higher than the real number of proxies — that lets a
browser choose its own address again.

### Local compose setup

`compose.yaml` runs an nginx `proxy` service (config in `proxy/nginx.conf`) in front of
`next-frontend` and sets `TRUSTED_PROXY_HOPS=1` on the Next container:

- The browser reaches the app at `http://localhost:3001`, which is the proxy. The Next
  container publishes no host port, so nothing can skip the proxy.
- The proxy **overwrites** `X-Forwarded-For` with the socket address it saw, so a header
  forged by the browser never reaches Next. It also forwards the HMR websocket.
- Vitest pins `TRUSTED_PROXY_HOPS=0` in `vitest.setup.ts`. Tests that need a trusted hop
  override it explicitly.

