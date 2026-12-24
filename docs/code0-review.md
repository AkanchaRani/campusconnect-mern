# Code0 development review log

Record only reviews actually run in the Code0 chat. For each review, save the useful point from its response, check the relevant implementation or existing test yourself, then write the outcome. Do not claim Code0 generated or tested code unless that happened.

## Connect Code0

1. Open the CampusConnect folder in VS Code.
2. In the activity bar, open CodeZero and choose Chat.
3. Connect OpenRouter from CodeZero Settings, or use the CodeZero command Connect OpenRouter to sign in. Select an available free model.
4. In Chat, choose CampusConnect as the repository. The current implementation is already committed and pushed.

Code0 is useful here for codebase-aware reviews. Use the prompts below and ask it to review without making changes.

## Review 1 — Registration and ticket security

Open server/src/app.js and server/src/event.js, then ask Code0:

> Review event registration, ticket verification and check-in for race conditions, authorization gaps and accidental exposure of student details. Do not edit files. Cite the route or schema field for each finding.

- Code0 response summary — pending actual review
- Independent verification — compare findings with the organizer authorization checks, single-use check-in update and public event serializer. Existing API tests cover ownership and repeat check-in.
- Result or follow-up — pending actual review

## Review 2 — Account validation

Open shared/validation.js and server/src/authRoutes.js, then ask Code0:

> Review signup and password reset validation against the shared browser rules. Check email edge cases, password confirmation and server-side enforcement. Do not edit files. Cite code locations and give a few edge-case examples.

- Code0 response summary — pending actual review
- Independent verification — compare the browser and server imports and inspect the invalid signup API cases in server/test/events.test.js.
- Result or follow-up — pending actual review

## Review 3 — Phone ticket flow

Open client/src/WorkspaceTools.jsx and client/src/main.jsx, then ask Code0:

> Trace a phone scanning a ticket link, signing in as an organizer and viewing registration details. Look for lost ticket state, wrong-role access or camera cleanup issues. Do not edit files. Cite the UI and API checks involved.

- Code0 response summary — pending actual review
- Independent verification — trace fragment handling in the app and the organizer-only verification route in server/src/app.js.
- Result or follow-up — pending actual review

## Review 4 — Integration failure handling

Open server/src/integrations.js and server/src/app.js, then ask Code0:

> Review Gemini and Brevo API failures, secret handling, timeouts and user-facing errors. Do not edit files. Identify any issue that could expose a key or falsely report an email as sent.

- Code0 response summary — pending actual review
- Independent verification — inspect that API keys stay in server environment variables, email failure is reported separately from saved registrations, and provider mock tests exist.
- Result or follow-up — pending actual review
