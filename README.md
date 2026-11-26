# 14Dev

A practice-problem judge: React + Vite frontend, Express + MongoDB backend, Judge0 for running code, Gemini for the tutor, Cloudinary for editorial videos.

## Run it

```bash
# backend
cd backend
cp .env.example .env     # fill in your keys
npm install
npm run dev              # http://localhost:3000

# frontend
cd frontend
cp .env.example .env     # VITE_API_URL=http://localhost:3000
npm install
npm run dev              # http://localhost:5173
```

On first start the backend runs `User.syncIndexes()`, which removes the old
`problemSolved` unique index that blocked a second user from solving the same problem.

See CHANGES.md for what was fixed.
