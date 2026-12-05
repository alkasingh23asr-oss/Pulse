# Notes

## Key design decisions

- The server controls balance and billing. The app only displays what it returns.
- Rs 1 per started minute, with the first minute debited when the call connects.
- Charges come from the server clock, so extra heartbeats never add charges.
- At zero balance the caller finishes the paid minute, then the call ends.
- One active call per user, so a double tap cannot create two calls.
- No heartbeat for 45 seconds ends the call.
- Data is kept in memory to keep the system small. It resets on restart.

## AI use

The backend, app, tests and documentation were written with an AI coding assistant.

## One thing the AI got wrong that I fixed by hand

The first version of the billing code could overcharge when the app disappeared.
For example, if the last heartbeat came at 55 seconds and the app was then
closed, the server was still waiting for the 45 second timeout when minute 2
began, so it charged Rs 2 for a 55 second call.

An AI review of the code found this and suggested the fix. I added the test for
this case to `billing.test.ts` and saw it fail (charged 2, expected 1). Then I
typed the change into `billing.ts` by hand: when the connection is lost, any
minute charged after the last heartbeat is refunded. After that all 7 tests
passed.

## Known limitations

- OTP requests are not rate limited, and a new code resets the attempt count.
- Logging out does not cancel the token on the server.
- A top-up retried after a network failure could be added twice.
- If the app stays in the background, the call can end as "connection lost".
