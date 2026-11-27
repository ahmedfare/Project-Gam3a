# VS Code port forwarding and Server Actions

## Diagnosis and fix

Next.js 16.4.6 compares the host from the browser's `Origin` with the first value in `X-Forwarded-Host`, or `Host` if the forwarded header is absent. Microsoft Dev Tunnels terminates HTTPS and can rewrite forwarded headers. A sign-in page can load normally while its POST is rejected if the browser sends the public hostname and Next.js sees a different upstream hostname. This rejection happens before the sign-in action calls Supabase. [Next.js Server Actions configuration](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverActions) and [Microsoft Dev Tunnels web forwarding](https://learn.microsoft.com/en-us/azure/developer/dev-tunnels/security#web-forwarding)

`next.config.ts` accepts one exact Dev Tunnels hostname from `ARABTESTERS_DEV_TUNNEL_HOST` during `next dev`. It uses that hostname for Server Actions and for development assets and endpoints. Invalid or wildcard values stop development startup. An empty setting keeps the default same-origin checks. Production builds and servers ignore the tunnel setting.

## Configure VS Code port forwarding

1. In VS Code, open **Ports**, forward **3126**, and set **Port Visibility → Public**. Copy the HTTPS **Forwarded Address** for that port. [VS Code port forwarding](https://code.visualstudio.com/docs/debugtest/port-forwarding)
2. Add one line to the project's existing `.env.local`. Replace the example with the hostname from the copied address. For an address like `https://your-tunnel-3126.usw2.devtunnels.ms/`, use:

   ```dotenv
   ARABTESTERS_DEV_TUNNEL_HOST=your-tunnel-3126.usw2.devtunnels.ms
   ```

   Use the hostname alone, including any region label VS Code supplied. Replace the value if VS Code generates a new address.
3. Stop the running development server with **Ctrl+C** and start it again.

   ```powershell
   npm.cmd run dev -- --hostname localhost --port 3126
   ```

4. Open the copied HTTPS address in a fresh private browser window. Continue through the tunnel prompt if it appears, navigate to `/sign-in`, and sign in with an existing test account. Confirm the assigned dashboard opens on the forwarded hostname. Sign out and sign in once more. Check that `http://localhost:3126/sign-in` still works too.

## Diagnose a remaining failure

- For a header mismatch, the Next.js terminal logs that `x-forwarded-host` or `host` does not match `origin`. Verify the origin hostname in the log is exactly the value in `.env.local` and that the active dev process was restarted.
- For a stale or unknown action identifier, inspect the sign-in POST response for `x-nextjs-action-not-found: 1` or the terminal for an action-not-found error. Reload the sign-in page after restarting to obtain the current action identifier. If a fresh page still uses a stale manifest, stop the development server, move the generated `.next/dev` directory aside, and restart. [Next.js Server Actions and deployment skew](https://nextjs.org/docs/app/guides/data-security#closures-and-encryption)

## Verification

- `npm.cmd run lint -- --max-warnings=0`, `npm.cmd run typecheck`, and `npm.cmd run build` passed.
- The Next.js config loader confirmed that the exact hostname is development-only and that URL, port, wildcard, list, and unrelated-domain values are rejected.
- A local Turbopack browser test reproduced the exception with a simulated forwarded origin and a different upstream host. With the fix, localhost and the exact configured origin reached a test Auth service. A different Dev Tunnels hostname was rejected before Auth. A stale action identifier produced the separate action-not-found response. The actual public VS Code tunnel was not exercised.
