# Pulse

A small paid audio-call app. A caller spends wallet credit to talk to a listener,
billed per minute. Audio is mocked.

- `backend/`: Node.js + TypeScript + Express, in-memory store
- `mobile/`: React Native with Expo (chosen track)

## Requirements

- Node.js 24 or newer
- Expo Go on an Android phone (an Expo account may be required)
- Phone and computer on the same network

## Run

Terminal 1, backend (port 3000):

```
cd backend
npm install
npm run dev
```

Terminal 2, app:

```
cd mobile
npm install
npx expo start
```

Scan the QR code with Expo Go. The app finds the backend on the same computer as
Expo. To use a different server, set `EXPO_PUBLIC_API_URL`. If the phone cannot
reach the server, allow Node.js through the firewall.

## Test accounts

| Item | Value |
|---|---|
| Caller | `+910000000001`, starts with Rs 0 |
| Listener | Asha (`asha`), accepts automatically |
| OTP | Shown on the login screen and in the backend terminal (mock SMS) |

The OTP expires after 2 minutes. Data resets when the backend restarts.

## Top up

Tap **Top up Rs 5** in the app, or call `POST /wallet/topups` with
`{ "amount": 5 }` and the login token.

## Tests

```
cd backend
npm test
npm run typecheck
```

## Billing rules

- Rs 1 per started minute. The first minute is debited when the call connects.
- 60 seconds bills Rs 1 and 61 seconds bills Rs 2.
- Charges follow the server clock, so repeated heartbeats do not add charges.
- When the balance is 0, the call continues to the end of the paid minute and then ends.
- If no heartbeat arrives for 45 seconds, the call ends as `connection_lost`.
- A user can have one active call. Starting again returns the same call.

## API

All routes except `/auth/*` need `Authorization: Bearer <token>`.

| Route | Body | Returns |
|---|---|---|
| `POST /auth/otp/request` | `{ "phone" }` | `sent`, `dev_code` (not in production) |
| `POST /auth/otp/verify` | `{ "phone", "code" }` | `token`, `user` |
| `GET /wallet` | | `balance`, `currency` |
| `POST /wallet/topups` | `{ "amount" }` (whole rupees, 1 to 10000) | `balance`, `currency` |
| `POST /calls` | `{ "listener_id" }` | call state |
| `GET /calls/:id` | | call state |
| `POST /calls/:id/heartbeat` | | call state |
| `POST /calls/:id/end` | | call state |

Call state:

```
{
  "call": { "id", "listener", "status", "end_reason", "elapsed_seconds", "charged" },
  "balance": 4,
  "heartbeat_interval_seconds": 15
}
```

The app sends a heartbeat every 15 seconds and reads the call every second to
update the screen.
