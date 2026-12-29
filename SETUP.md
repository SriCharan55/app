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
