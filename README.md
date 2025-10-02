# SmartEvent Organizer - Backend

Lightweight Express API for event management, basic AI-assisted description generation, and simple email-based pseudo-auth. Uses:
- Express + CORS
- Supabase (Postgres + JS client)
- OpenAI (optional; graceful fallback if key missing)
- Jest + Supertest (basic integration tests)

---

## 1. Quick Demo (Single Command)

From the `server` directory run (installs deps then starts dev server):

```bash
npm install && npm run dev
```

Then visit:  
Health check: http://localhost:3001/health  
List events: http://localhost:3001/api/events

---

## 2. Directory Structure

```
server/
  index.js
  routes/
    auth.js
    events.js
    ai.js
  lib/
    supabase.js
  tests/
    api.test.js
  .env (local only, DO NOT COMMIT)
```

---

## 3. Environment Variables (.env example)

Create `server/.env` (DO NOT expose real keys publicly):

```
SUPABASE_URL=YOUR_SUPABASE_URL
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY   # Keep secret. Server-side only.
OPENAI_API_KEY=YOUR_OPENAI_KEY                    # Optional: omit to disable AI.
PORT=3001
NODE_ENV=development
```

If `OPENAI_API_KEY` is missing, AI endpoints return `503`.

---

## 4. Run Scripts

| Command            | Description                          |
|--------------------|--------------------------------------|
| `npm start`        | Start server (prod mode)             |
| `npm run dev`      | Start with nodemon (reload)          |
| `npm test`         | Run Jest + Supertest suite           |

---

## 5. Auth Model (Temporary / Simplified)

- POST `/api/auth/login` with `{ email }`
- Server creates/fetches user in `users` table
- Returns a pseudo token: `base64(userId:email)`
- This token is NOT a JWT and NOT secure (for demo only)
- Current event routes are public (no auth enforced)
- Replace later with real Supabase Auth (or other provider)

---

## 6. API Endpoints

Base URL (local): `http://localhost:3001`

### Health
| Method | Path      | Auth | Description |
|--------|-----------|------|-------------|
| GET    | /health   | No   | Liveness check |

### Auth
| Method | Path              | Body Example                         | Description |
|--------|-------------------|--------------------------------------|-------------|
| POST   | /api/auth/login   | `{ "email": "user@example.com" }`    | Create/find user; returns token |
| POST   | /api/auth/verify  | (Header: `Authorization: Bearer <token>`) | Verifies token |
| GET    | /api/auth         | -                                    | (Temporary) returns events list (legacy) |

### Events (Public in current build)
| Method | Path                                   | Body Example |
|--------|----------------------------------------|--------------|
| GET    | /api/events                            | - |
| GET    | /api/events/:id                        | - |
| POST   | /api/events                            | `{ "title":"Launch", "date":"2025-12-01T12:00:00Z", "description":"...", "location":"NYC", "status":"draft" }` |
| PUT    | /api/events/:id                        | Same shape as POST |
| POST   | /api/events/:id/collaborators          | `{ "email": "collab@example.com" }` |

Response object (event):
```
{
  "id": "uuid",
  "title": "string",
  "date": "ISO string or null",
  "description": "string",
  "location": "string",
  "status": "draft|published|ongoing",
  "created_at": "...",
  "updated_at": "...",
  "event_collaborators": [
     { "user": { "id": "uuid", "email": "..." }, ... }
  ]
}
```

### AI (Requires `OPENAI_API_KEY`)
| Method | Path                                 | Body Example | Description |
|--------|--------------------------------------|--------------|-------------|
| POST   | /api/ai/generate-description         | `{ "eventTitle":"Tech Summit", "eventType":"conference", "audience":"engineers", "tone":"professional" }` | Returns `{ description }` |
| POST   | /api/ai/enhance-description          | `{ "currentDescription":"...", "improvements":"shorter and energetic" }` | Returns `{ enhancedDescription }` |

Error codes: `503` (AI disabled), `400` (validation), `500` (server/AI failure)

---

## 7. Example cURL Calls

Login:
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@example.com"}'
```

Create Event:
```bash
curl -X POST http://localhost:3001/api/events \
  -H "Content-Type: application/json" \
  -d '{"title":"Demo","date":"2025-01-20T18:00:00Z","description":"Test","location":"Remote","status":"draft"}'
```

Generate Description:
```bash
curl -X POST http://localhost:3001/api/ai/generate-description \
  -H "Content-Type: application/json" \
  -d '{"eventTitle":"AI Summit 2025"}'
```

---

## 8. Postman Collection (Import JSON)

Save as `SmartEvent.postman_collection.json` and import:

```json
{
  "info": {
    "name": "SmartEvent API",
    "_postman_id": "smartevent-collection-id",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Health",
      "request": { "method": "GET", "url": "{{baseUrl}}/health" }
    },
    {
      "name": "Auth - Login",
      "request": {
        "method": "POST",
        "header": [{ "key": "Content-Type", "value": "application/json" }],
        "url": "{{baseUrl}}/api/auth/login",
        "body": { "mode": "raw", "raw": "{ \"email\": \"user@example.com\" }" }
      }
    },
    {
      "name": "Auth - Verify",
      "request": {
        "method": "POST",
        "header": [
          { "key": "Content-Type", "value": "application/json" },
          { "key": "Authorization", "value": "Bearer {{token}}" }
        ],
        "url": "{{baseUrl}}/api/auth/verify"
      }
    },
    {
      "name": "Events - List",
      "request": { "method": "GET", "url": "{{baseUrl}}/api/events" }
    },
    {
      "name": "Events - Get One",
      "request": { "method": "GET", "url": "{{baseUrl}}/api/events/{{eventId}}" }
    },
    {
      "name": "Events - Create",
      "request": {
        "method": "POST",
        "header": [{ "key": "Content-Type", "value": "application/json" }],
        "url": "{{baseUrl}}/api/events",
        "body": {
          "mode": "raw",
          "raw": "{ \"title\": \"Launch\", \"date\": \"2025-12-01T12:00:00Z\", \"description\": \"Desc\", \"location\": \"NYC\", \"status\": \"draft\" }"
        }
      }
    },
    {
      "name": "Events - Update",
      "request": {
        "method": "PUT",
        "header": [{ "key": "Content-Type", "value": "application/json" }],
        "url": "{{baseUrl}}/api/events/{{eventId}}",
        "body": {
          "mode": "raw",
          "raw": "{ \"title\": \"Launch Updated\", \"date\": \"2025-12-01T12:00:00Z\", \"description\": \"Updated\", \"location\": \"Remote\", \"status\": \"published\" }"
        }
      }
    },
    {
      "name": "Events - Add Collaborator",
      "request": {
        "method": "POST",
        "header": [{ "key": "Content-Type", "value": "application/json" }],
        "url": "{{baseUrl}}/api/events/{{eventId}}/collaborators",
        "body": {
          "mode": "raw",
          "raw": "{ \"email\": \"collab@example.com\" }"
        }
      }
    },
    {
      "name": "AI - Generate Description",
      "request": {
        "method": "POST",
        "header": [{ "key": "Content-Type", "value": "application/json" }],
        "url": "{{baseUrl}}/api/ai/generate-description",
        "body": { "mode": "raw", "raw": "{ \"eventTitle\": \"AI Summit 2025\" }" }
      }
    },
    {
      "name": "AI - Enhance Description",
      "request": {
        "method": "POST",
        "header": [{ "key": "Content-Type", "value": "application/json" }],
        "url": "{{baseUrl}}/api/ai/enhance-description",
        "body": { "mode": "raw", "raw": "{ \"currentDescription\": \"Great event.\", \"improvements\": \"More energetic\" }" }
      }
    }
  ],
  "variable": [
    { "key": "baseUrl", "value": "http://localhost:3001" },
    { "key": "token", "value": "" },
    { "key": "eventId", "value": "" }
  ]
}
```

---

## 9. Testing

```bash
npm test
```

Adjust Supabase test schema / data as needed (tests assume tables exist).

---

## 10. Future Improvements

- Replace pseudo auth with real Supabase Auth JWT
- Add RLS policies
- Validation layer (Zod / Joi)
- Rate limiting & request logging
- Pagination & filtering for events
- Separate AI provider abstraction

---

## 11. Notes

Service Role key must NEVER be exposed to the mobile client. Current public endpoints are for rapid prototyping only—lock down before production.

---

Happy building.