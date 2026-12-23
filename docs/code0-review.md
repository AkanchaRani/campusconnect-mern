# Code0 review log

Use the Code0 extension in VS Code for the following reviews. These are suggested activities, and their outcomes have yet to be recorded. Keep only activities you actually perform and describe what Code0 returned.

## 1. Registration concurrency

Open `server/src/app.js`. Ask Code0 to review the conditional registration update for duplicate emails and simultaneous requests.

- Code0 response and how it helped — pending
- Independent verification — run `npm test` and inspect the concurrent registration test
- Final outcome — pending

## 2. Event validation

Open `server/src/event.js` and `server/src/app.js`. Ask Code0 to identify invalid inputs and error response gaps.

- Code0 response and how it helped — pending
- Independent verification — exercise invalid dates, categories and capacities
- Final outcome — pending

## 3. React workflow review

Open `client/src/main.jsx`. Ask Code0 to review registration and cancellation state handling.

- Code0 response and how it helped — pending
- Independent verification — register and cancel in the browser
- Final outcome — pending

## 4. API test coverage

Open `server/test/events.test.js`. Ask Code0 to suggest missing edge cases for event management authorization.

- Code0 response and how it helped — pending
- Independent verification — add or run relevant tests and inspect results
- Final outcome — pending
