# What changed

## Backend bugs fixed
- **Submissions were always judged wrong.** Judge0 returns `status: { id }`, but the code read `test.status_id`, which was undefined. Results are now normalised so `status_id` is always set.
- **Wrong answer and runtime error were swapped.** Judge0 status 4 is *Wrong Answer*; it was being recorded as `error`, and real errors as `wrong`.
- **Compile errors showed no message.** Only `stderr` was used; now `compile_output` / `stderr` / `message` are used.
- **Any submission marked the problem solved**, even a wrong one. Now only accepted submissions do.
- **Solved problems were duplicated** (`includes()` compared an ObjectId to a string). Now uses `$addToSet`.
- **Second user couldn't solve a solved problem**: `unique: true` on the `problemSolved` array made a collection-wide unique index. Removed, and the old index is dropped on startup.
- **Login crashed** with an unknown email (null user). Now returns "Invalid Credentials".
- **Admin got logged out when creating another admin**: `adminRegister` replaced the admin's own cookie with the new user's token.
- **Admin check trusted the JWT role**; it now checks the role in the database.
- **Public signup accepted any field** from the body; now only whitelisted fields.
- **Video thumbnails were broken**: `cloudinary.image()` returns an `<img>` HTML tag, not a URL. Now uses `cloudinary.url()`.
- **Multiple videos per problem** could be saved, though only one shows. Now one per problem.
- **Run results showed base64 text** for input/expected output. All fields are decoded; code is sent base64 too, so non-ASCII code works.
- **Empty problem list returned 404**, which showed as an error on the homepage. Now returns `[]`.
- **Missing problem crashed run/submit** with a 500. Now 404.
- **Deleting a problem left orphans** (submissions, solved lists, videos). Now cleaned up.
- **Reference solutions were only checked against examples**; now also against hidden tests, with a clear error naming the failing case.
- **AI tutor didn't fall back** when the configured Gemini model doesn't exist (404). Now it tries the next model. It also sees the user's current editor code.
- Cookies are now `httpOnly` + `sameSite`; Redis host, CORS origin, port and Judge0 URL come from env (see `.env.example`).
- Added `GET /problem/admin/:id` (admin only, includes hidden tests) for the new edit form, plus an `npm start` script.

## Frontend bugs fixed
- **AI chat never sent your question**: it posted the old message list from before your message was added, after a fake seeded conversation.
- **Login errors were never shown**: the whole axios error object was stored in Redux; now a readable message.
- **Logging in replaced the page with a spinner** (shared `loading` flag), resetting the form.
- **Problem page crashed** if a language had no starter code.
- **Switching language wiped your code.** Drafts are now saved per problem and language (localStorage).
- **"Update Problem" linked to a page that didn't exist.** It now exists, with a full edit form.
- **Deleting a video removed the whole problem from the list.**
- **Difficulty badges were always red** in admin (compared to "Easy" instead of "easy").
- Problem page was reachable signed out (then failed with 401). All app routes are now protected.
- Signup now shows the exact password rules the backend enforces.

## New design
A custom light theme (Bricolage Grotesque, IBM Plex Sans, JetBrains Mono) with an indigo accent, replacing daisyUI defaults. The code editor uses a matching light theme.
- Homepage with progress by difficulty, a board of every problem, search and filters.
- Problem workspace with resizable panes, a collapsible console, per-case run results, verdict view, keyboard shortcuts (Ctrl/Cmd+Enter to run, +Shift to submit), and a matching Monaco theme.
- Tutor chat with markdown and code rendering, suggested prompts and retry on failure.
- Admin area with shared navigation, an overview, a sectioned create/edit form with code editors, and drag-and-drop video upload.
- Routes are code-split, so the editor only loads on the problem page.

## New features
### Profile and activity (`/profile`)
- Submission heatmap for the last year, in your own timezone.
- Current and best daily streak, acceptance rate, total submissions.
- Problems solved by difficulty, languages used, and recent submissions.
- Backend: `GET /user/profile?tz=Asia/Kolkata`.

### Saved problems
- Bookmark any problem from the problem list or from the problem page.
- "Saved" filter on the homepage shows only your saved problems.
- Deleting a problem removes it from everyone's saved list.
- Backend: `GET /problem/bookmarks`, `POST /problem/bookmark/:id` (toggles), new `bookmarks` field on users.

## AI tutor reliability
- Tries several current Gemini models, moving on quickly when one is overloaded (503) or missing (404).
- Optional backup provider: set `BACKUP_AI_KEY` (free Groq key from console.groq.com/keys) and the tutor switches to it when Gemini is busy. Works with any OpenAI-compatible API via `BACKUP_AI_URL` and `BACKUP_AI_MODELS`.
