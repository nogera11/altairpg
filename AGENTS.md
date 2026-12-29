<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Store client identification images in private Storage with owner/manager-scoped read policies and only store their object paths on clients; sensitive documents must never use public URLs.
- Open admin identification previews in an on-demand dialog using short-lived signed URLs; portfolio lists must not eagerly load private documents.
- Scope daily-route reads by the selected client's owner from the server-authorized team and include viewer/owner IDs in query keys; database policies enforce access while counters and optimized trips share the same filtered data.
- Filter daily-route loans by client-level recorded payments on the local calendar day, including zero visits, and refresh at midnight; this keeps the list, counters, and trips consistent after collection without altering portfolio balances.
- Use dnd-kit delayed mouse/touch sensors for client-card reordering, excluding embedded controls; keep manual order in route-scoped view state so search and payment refreshes do not reset it or change loan data.
- Derive reconciliation comparisons from the same RLS-visible loan payments, grouped by payment collector and local calendar date; load worker names through the authorized team function and key queries by viewer to prevent mixed-session summaries.
- Treat zero payments as persisted no-collection visits in the shared loan-progress calculation so route and portfolio states agree without inflating collections.
- Credit history reads RLS-visible loans and payments keyed by viewer and uses shared loan progress; payment writes use the existing authenticated payments table and invalidate related portfolio views to keep balances consistent.
- Renewal links pass a validated client ID in the new-loan route search; the existing-client form and RLS-visible client list are reused so renewal does not duplicate clients or bypass access checks.
- Pass every freshly selected identification file, from camera or gallery, directly to the authenticated scanner and validate extracted birth dates with the shared client validator; this avoids missed or stale photo scans and invalid form dates.
- Activate camera capture through a native file input over its styled label with image/* and environment capture, not a scripted click on display:none; Android camera providers need a directly activated, broadly image-compatible picker.
- Guard the client record and default absent loan, message, and payment collections before rendering existing-client details; incomplete query results must not crash the loan form.
- Validate worker usernames with the shared validator so every account mixes letters and digits; check it on the client before submit and again in the server function that creates or edits the account.
- Resolve new-loan interest through the shared interest helper and enforce it with a database trigger using authenticated roles; disabling the field alone must never be the authorization boundary.
- Read typed money amounts through the shared amounts helper so a comma or a dot both work as the decimal separator; never parse an amount input with Number() directly. Money inputs show a dot every thousand through the same helper, and deleting a digit from a whole number keeps it whole.
- Cancel loans and payments through the authenticated atomic database function, archiving originals and checking manager scope before removal; active queries then consistently exclude canceled records without erasing the audit trail.
- Derive daily dashboard goals from opening balances and installments, count zero payments as visits but not paid credits, deduplicate clients, and refresh on the local day boundary; this keeps collection percentages stable after same-day payoff.
- Keep the right-side collection menu derived from the daily route's authorized pending items and manual order, with unique clients revealed in ten-item scroll batches; open it with a passive right-edge leftward swipe that ignores vertical scrolls, form fields, and open dialogs to avoid conflicting with other controls, close it with a rightward swipe, and persist the manual client order in browser storage keyed by the signed-in user so the arranged order survives closing the menu and reloading.
- Render every displayed client phone through the shared phone-link helper so tapping it opens the dialer with the sanitized number; never hand-build tel: URLs or leave phones as plain text.
- Route administrators alone manage their own collectors' four feature permissions; default them to enabled, hide revoked screens and actions, refresh permissions on navigation, and enforce create, payment, and cancellation writes through authenticated database checks.
- Order managed permission lists by user_roles.user_id; that table has no creation timestamp, so timestamp ordering prevents the entire list from loading.
- Persist the local issue day in fecha_inicio and use isLoanCollectionDue for route eligibility and daily targets; this keeps collection scheduling aligned without shifting loan progress or disbursements.
- Store route capital as immutable signed authenticated movements (positive additions, negative withdrawals) and calculate continuous cash with an RLS-invoker aggregate by client owner and local day; this preserves manager scope and opening cash without changing loan balances.
