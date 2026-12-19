# HTTPS deployment

The Caddyfile terminates TLS for the frontend and proxies `/api/*` and `/health` to the backend on the same origin. Caddy obtains and renews certificates automatically through ACME.

## Requirements

- A public DNS record for `FINORA_DOMAIN` pointing to this server.
- Inbound TCP ports 80 and 443 open and forwarded to Caddy.
- Caddy installed and running on the host.
- Next.js listening on `127.0.0.1:3000` and the API on `127.0.0.1:4000`.

Set `FINORA_DOMAIN` in the environment used by Caddy, then validate and run the configuration:

```powershell
$env:FINORA_DOMAIN = "app.example.com"
caddy validate --config deploy/Caddyfile
caddy run --config deploy/Caddyfile
```

Configure the backend environment with `NODE_ENV=production`, `FRONTEND_ORIGIN=https://app.example.com`, and a private PostgreSQL `DATABASE_URL`. Build the frontend with `NEXT_PUBLIC_API_URL` unset so requests use the same HTTPS origin. Do not expose port 4000 publicly; allow access only from the local reverse proxy.

For a production host with a firewall or cloud security group, allow inbound ports 80 and 443 to Caddy. Caddy redirects HTTP to HTTPS and provisions the certificate; the API sets `Secure` session cookies when `NODE_ENV=production`.
