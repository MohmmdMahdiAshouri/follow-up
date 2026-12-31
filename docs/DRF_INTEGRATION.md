# Future Django REST Framework (DRF) Integration Guide

ClinicFlow's frontend consumes typed JSON API endpoints via `src/lib/api-client.ts`, keeping all components decoupled from database internals.

## Response Envelope

All Next.js API Route Handlers return:

```json
{
  "data": { ... },
  "meta": { "total": 24, "page": 1, "pageSize": 15, "totalPages": 2 },
  "error": { "code": "...", "message": "...", "fieldErrors": {} }
}
```

To migrate to Django REST Framework:

1. Point `NEXT_PUBLIC_API_BASE_URL` to your DRF origin (e.g., `https://api.clinicflow.ir`).
2. Add a DRF custom renderer wrapping serializer payloads in `{ "data": ..., "meta": ... }` (or add a thin adapter in `src/lib/api-client.ts`).
3. Map DRF `snake_case` serializer fields to TypeScript `camelCase` DTOs via `djangorestframework-camel-case`.
4. Replace cookie session auth endpoints (`/api/auth/*`) with DRF JWT / HttpOnly cookie authentication while preserving `credentials: "include"`.
5. Keep all mock fixtures and scenarios isolated inside `src/mock/` solely for development seeding and automated tests.
