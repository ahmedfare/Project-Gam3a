# Available Cycles investigation

## Request path

1. Company cycle creation interprets the fields labeled UTC as UTC instants. The request RPC stores those instants and sets `pending_approval`.
2. Admin approval transitions the stored status to `open`, records a Team Leader assignment, and writes an audit event in the same transaction. The UI labels the stored `open` status **Approved**.
3. The Tester page calls `available_test_cycles()` with the signed-in user's session. The database requires the current Tester role, stored status `open`, a reached start and unexpired end, a current Team Leader assignment, and a matched saved device category when the cycle specifies categories. The discovery RPC excludes cycles the Tester already joined. A separate browser filter narrows the returned list.
4. `available_test_cycles()` is a security-invoker function and the cycle table's RLS also applies. Approval and current availability are independent conditions.

## Verification

- Lint with zero warnings, TypeScript, and production build passed.
- [Discovery SQL regression](../../supabase/tests/available-test-cycles.sql) passed against a local Postgres engine with Auth and Storage schema stubs. It covers approved and eligible cycles, pending approval, future start, the exact expiration boundary, mismatched devices, joined cycles, and unauthorized callers.
- A browser run against a simulated Supabase API backed by local Postgres reproduced the complete Company request and Admin approval flow. The already signed-in Tester saw the new cycle after navigating back to the previously visited discovery page.

To repeat the SQL regression after applying migrations to a **disposable local** Supabase database, run `psql "$env:LOCAL_DEV_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/available-test-cycles.sql` in PowerShell. The script rolls back the fixtures.

## Live diagnosis

The affected live row and Tester's session were unavailable for verification. The local evidence did not reproduce an eligible cycle being hidden. No application, migration, or RLS changes were made.

Run [the read-only diagnostic](../../supabase/diagnostics/available-cycle.sql) in the affected project's SQL Editor with the cycle and Tester UUIDs substituted. Share the final `diagnosis` JSON. It contains predicate results and UTC times and omits identities. If both `visible_under_cycle_rls` and `listed_by_discovery_rpc` are true, the next check is the browser's selected device filter and the app's authenticated RPC response. If either is false, the reported predicates identify what to check in the live database.

