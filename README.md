# CampusConnect

CampusConnect is a campus event directory for students and event organizers. It brings workshops, cultural programs, sports and academic activities into one searchable workspace. Students can register and cancel from their account, and organizers can manage events they created.

![CampusConnect landing page](docs/landing.png)

The public landing page includes event previews and account entry points. After signing in, users enter their workspace.

![CampusConnect workspace](docs/discover.png)

![Redesigned dashboard with sample data](docs/dashboard.png)

## Features

- Browse upcoming events and filter by category or search by title, venue and organizer.
- Create, edit and delete events with date, capacity and required-field validation.
- Register with a name and email. Duplicate registrations and overbooking are rejected.
- View and cancel registrations from the signed-in account.
- Sign up, log in and log out with student or organizer accounts.
- Verify email addresses, resend verification links and reset passwords using Brevo.
- Organizer accounts can create and manage their own events. Signed-in users can register and view their registrations across browsers.
- Responsive interface with original category illustrations and clear feedback.
- Optional Gemini-assisted event description drafts and Brevo registration and cancellation emails.
- Monthly calendar with date filtering.
- QR tickets for new registrations and organizer-only, single-use check-in.
- Organizer analytics for registrations, attendance and remaining seats.
- Gemini-ranked event recommendations based on selected interests.

## Technology

React and Vite power the frontend. Node.js and Express serve the REST API. MongoDB stores events and registrations through Mongoose. Supertest and the Node.js test runner exercise the API against a real MongoDB instance.

## Architecture

Signup and password reset validate email format, require matching password confirmation, and enforce 8–128 characters with uppercase, lowercase, a number and a special character. The browser shows requirements as the user types. The API independently enforces the same rules. Existing passwords remain usable for login.

```text
React UI → REST API (Express) → Mongoose → MongoDB
```

- `client/src` contains the interface, API client and illustrations.
- `server/src/app.js` contains routes and error handling.
- `server/src/event.js` defines the event and embedded registration schema.
- `server/src/index.js` connects to MongoDB and starts the API.
- `server/test` contains integration tests.

Registration uses a conditional database update to check availability and email uniqueness atomically. Accounts and sessions are stored in MongoDB. Passwords are salted and hashed with scrypt. Sessions use random tokens in HTTP-only, SameSite cookies, with token hashes stored on the server. Event edits and deletion require the owning organizer account. Public event responses omit attendee details and key hashes.

## Setup

Requirements are Node.js 20.19+ or 22.12+ (a current supported release is recommended), npm and a running MongoDB instance.

1. Clone this repository and open its root directory.
2. Run `npm ci`.
3. Copy `server/.env.example` to `server/.env` and adjust the values if needed.
4. Start MongoDB locally, or set `MONGODB_URI` to your own MongoDB connection string.
5. Optionally run `npm run seed` to add sample events to an empty database.
6. Run `npm run dev` and open `http://127.0.0.1:5173`.

The API runs at `http://127.0.0.1:5000`. Set `VITE_API_URL` in `client/.env.local` to change its base URL, including the `/api` suffix. If the frontend origin changes, update `CLIENT_ORIGIN` in the server environment.

## Optional Gemini and Brevo setup

Add your own credentials to `server/.env` and restart the server. Never commit this file.

```dotenv
GEMINI_API_KEY=your_key
GEMINI_MODEL=gemini-3.5-flash-lite
BREVO_API_KEY=your_key
BREVO_SENDER_EMAIL=your_verified_sender
```

Create a Gemini key in [Google AI Studio](https://ai.google.dev/gemini-api/docs/get-started). With the key configured, the event form offers **Draft with Gemini**. The organizer reviews and edits the draft before publishing. Choose a model available to your account using `GEMINI_MODEL`.

For Brevo, create an API key and configure an approved sender in your account. Registration and cancellation trigger transactional emails. A provider failure does not undo the database operation, and the UI reports the delivery failure. Without credentials, these integrations are disabled and the core app still works. Check provider quotas and pricing before enabling them.

With Brevo configured, signup sends a verification link valid for 24 hours. Password reset links expire after one hour. Both links are single-use. Set `CLIENT_ORIGIN` to the exact frontend URL so links open the correct app. Without Brevo, local development permits signup without verification. Production requires Brevo configuration for new accounts.

### Calendar, tickets and analytics

Open **Calendar** to navigate months and select a date. After registering, open **My registrations** and choose **View ticket**. An organizer can open **Analytics**, scan with the camera, upload a QR image or paste the ticket code. Verification shows the student, event and registration status before the organizer confirms check-in. Each ticket can be checked in once by its event owner. Older registrations do not have QR tickets and must be registered again to obtain one.

### Scanning with a phone

New ticket QR codes contain a link to the app. The phone opens the verification view after the event owner signs in. For local testing, put the computer and phone on the same trusted Wi-Fi network. Set `VITE_PUBLIC_APP_URL` in `client/.env.local` to the computer's reachable address, such as `http://192.168.1.5:5173`. Add the same address to `CLIENT_ALLOWED_ORIGINS` in `server/.env`. Restart both development servers after changing these settings. The development frontend listens on the local network, and the API uses the page's hostname on port 5000 by default.

If Windows Firewall or the Wi-Fi network blocks connections, use an approved network configuration or deploy the app over HTTPS. Use HTTPS and a properly configured API URL for production. Old QR screenshots containing only a ticket code will not open a link. Reopen **View ticket** after restarting to get the new QR.

Under **Recommendations**, select interests and request a ranking. Gemini receives event IDs, titles, categories and dates along with the selected interests. Attendee names and emails are excluded. The server accepts only IDs from the candidate events.

Provider calls are covered by mocked tests. Live delivery and generation require your credentials and have not been verified in this environment. See [Gemini documentation](https://ai.google.dev/gemini-api/docs/get-started) and [Brevo documentation](https://developers.brevo.com/docs/send-a-transactional-email).

## Build and test

```bash
npm run build
npm test
```

Tests require a running MongoDB instance. Set `MONGODB_TEST_URI` to use a different server. Each test run creates and removes a uniquely named test database on that server. The tests cover event CRUD authorization, validation, duplicate registration, concurrent capacity checks, cancellation and persistence.

The frontend production build is written to `client/dist`. `npm start` starts the API. Serve the built frontend separately and configure its API URL and allowed origin for deployment.

## API overview

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API health |
| POST | `/api/auth/signup` | Create a student or organizer account |
| POST | `/api/auth/login` | Start a session |
| POST | `/api/auth/logout` | End a session |
| GET | `/api/auth/me` | Read the signed-in account |
| POST | `/api/auth/verify` | Verify an email using a single-use token |
| POST | `/api/auth/resend-verification` | Request a new verification link |
| POST | `/api/auth/forgot-password` | Request a password reset link |
| POST | `/api/auth/reset-password` | Set a new password using a single-use token |
| GET | `/api/workspace` | Read account events and registrations |
| GET | `/api/analytics` | Read the organizer's event statistics |
| POST | `/api/check-in` | Check in an owned event's ticket |
| POST | `/api/tickets/verify` | Preview an owned event's registration details |
| GET | `/api/events` | List events |
| POST | `/api/events` | Create event and return management key |
| PATCH | `/api/events/:id` | Update an owned event |
| DELETE | `/api/events/:id` | Delete an owned event |
| POST | `/api/events/:id/registrations` | Register name and email |
| DELETE | `/api/events/:id/registrations/:registrationId` | Cancel registration |
| POST | `/api/ai/description` | Generate an optional event description draft |
| POST | `/api/ai/recommendations` | Rank upcoming events for selected interests |
| GET | `/api/features` | Check integration availability |

## Known limitations

Organizer roles can be self-selected at signup. Organizer approval is not implemented. Older guest events and registrations are not automatically linked to new accounts. Seed events have no recoverable management key. Production deployment requires HTTPS, secure cookies and additional hardening. Live Brevo delivery and Gemini generation require valid credentials and remain to be checked in the configured environment.

## Code0 development experience

Code0 is installed in the development environment. **Hands-on Code0 review and verification are pending.** The implementation and tests currently described here were developed with Codex. Record actual Code0 interactions in [the review log](docs/code0-review.md), then update this section with the verified outcomes before submission.
