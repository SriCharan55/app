# Interview Prep AI

Use Node 22.12+ and npm. Start MongoDB and optionally Redis locally. Use fresh credentials. Rotate any credentials previously committed to Git, including the JWT signing secret, database password and Gemini key.

## Start the API

Run in the project root.

```sh
cd backend
npm ci
cp .env.example .env
```

Set JWT_SECRET to a strong random value and set GROQ_API_KEY in backend/.env. Set GROQ_MODEL to a model available on your account supporting JSON object mode. Run `node verify-groq.js` from backend for one live Learn More request using provider quota. Restart the backend after changing configuration. If GROQ_API_KEY is blank, the app uses GEMINI_API_KEY and GEMINI_MODEL instead. Remove REDIS_URL to disable Redis. Then run `npm start`. Check http://localhost:5000/health for database readiness.

## Start the web app

In a second terminal from the root run

```sh
cd frontend/app
npm ci
npm run dev
```

Open http://localhost:5173. For deployment set VITE_API_URL at build time to your API origin and CLIENT_ORIGINS on the API to a comma-separated list of exact frontend origins. Deploy both together. Session listings now return 20 summaries with questionCount. The next page uses before=createdAt_id from the last record. Existing sessions require no migration. Practice status is stored on each question.

## Verification

Run `npm test` in backend. The first run downloads a temporary MongoDB binary. Set TEST_REDIS_URL to a disposable Redis instance to enable the live cache test. Run `npm run build` in frontend/app.

## Operational limits

Redis caches validated AI questions for 24 hours and explanations for seven days per user, model and prompt. Load More bypasses the cache but the AI may still repeat questions. Treat Redis as private data storage. Use a private authenticated TLS connection for production. Redis outages bypass the cache. Identical in-flight requests and rate limits are coordinated within one Node process. Configure proxy handling and distributed rate limits before scaling horizontally. AI requests run synchronously. Session writes use compensating cleanup, so a process crash can leave orphaned questions. Profile uploads use local disk. Review storage, abuse controls and backups before public deployment.

## Paginated interview sessions

Both endpoints require the session owner's bearer token. The interview page uses paginated questions and separate progress. GET /api/sessions/:id remains available for older clients.

- GET /api/sessions/:id/questions?limit=20&filter=all returns session metadata, questions and pagination (hasMore and nextCursor). Limit defaults to 20 and accepts 1–50. Search uses a literal case-insensitive substring of question text, up to 200 characters. Filters are all, pinned, read and unread. Missing practiced flags count as unread.
- GET /api/sessions/:id/questions?filter=unread&search=redis combines filtering and search across the session. Pass the returned nextCursor as cursor for the next page. Keep the search and filter unchanged. A null nextCursor ends the list. Restart pagination after changes to search, filters, pin ordering or filter membership. Pages reflect live data, without snapshot isolation.
- GET /api/sessions/:id/progress returns totalQuestions, readQuestions, unreadQuestions, pinnedQuestions and rounded progressPercentage for the entire session. Fetch at session open and refresh after changes. The aggregation scans matching session records, so avoid requesting it on each page.

The Question index uses session ascending, isPinned descending, createdAt ascending and _id ascending. Verify the index exists before benchmarking if automatic index creation is disabled. Literal search can still examine the whole session. Run node --test pagination.test.js from backend to test a temporary 1,000-question fixture and print local timing and payload comparisons.

The interview page uses TanStack Query with five-minute question freshness and a 300 ms search debounce. The next 20 stored questions load within 320 pixels of the end. Once more than 50 questions are loaded, TanStack Virtual measures visible rows with five overscan rows on each side. Loaded pages stay in browser memory while active. Inactive searches expire after five minutes and inactive unsearched lists after fifteen. Logout clears the query cache. Only the explicit Generate More Questions button at the end of the unfiltered list requests new questions from AI.
