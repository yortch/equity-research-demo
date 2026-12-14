# Frontend – Equity Research Coverage (synthetic data)

React 19 + TypeScript + Vite 8 UI for the fictional coverage list. It is built against the
normative contract in [`../api/openapi.yaml`](../api/openapi.yaml); all data is synthetic and
nothing here is investment advice.

## Run locally

```bash
cd frontend
npm ci
npm run dev        # http://localhost:5173
```

The dev server proxies `/api` to the backend, which is expected on `http://localhost:8080`.
Override the target with `VITE_API_PROXY_TARGET`:

```bash
VITE_API_PROXY_TARGET=http://localhost:9090 npm run dev
```

If the backend is not running, the UI shows "Cannot reach the backend. Is it running on port
8080?" with a Retry button, and the environment badge shows "environment unknown".

## Scripts

| Script                   | What it does                                                                     |
| ------------------------ | -------------------------------------------------------------------------------- |
| `npm run dev`            | Vite dev server on port 5173 with `/api` proxy                                   |
| `npm run build`          | Type-check, then production build to `dist/`                                     |
| `npm test`               | Vitest (jsdom) – mocks `fetch` with response examples from the OpenAPI contract  |
| `npm run typecheck`      | `tsc --noEmit`                                                                   |
| `npm run contract:lint`  | Redocly lint of `../api/openapi.yaml` using `../api/redocly.yaml`                |
| `npm run contract:types` | Regenerate `src/api/schema.d.ts` from the contract (commit the result)           |
| `npm run contract:check` | Fail if `src/api/schema.d.ts` is out of date with the contract                   |
| `npm run verify`         | `contract:check` → `typecheck` → `test` → `build`                                |

## Notes

* Money values are contract strings with two fraction digits and are displayed verbatim with a
  `$` prefix; they are never parsed to floating point.
* Errors are RFC 9457 `application/problem+json`; the UI branches on the stable `code`
  (`INVALID_PARAMETER`, `COMPANY_NOT_FOUND`, `NOT_FOUND`, `INTERNAL_ERROR`). Fetch failures, and
  5xx responses without a problem body (e.g. the dev proxy when the backend is down), are
  reported as "backend unreachable".
