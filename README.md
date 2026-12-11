# <img width="35" height="35" alt="dashboard" src="https://github.com/user-attachments/assets/c3c5982f-b8aa-43c5-9dd8-ffb7782097f9" /> UniFi Gateway Dashboard

Terminal dashboard for real-time UniFi gateway throughput, latency, infrastructure inventory, and client activity.

<img width="1498" height="1494" alt="Screenshot 2025-10-17 at 1 30 22 AM" src="https://github.com/user-attachments/assets/74a80443-0f7c-47b7-af2e-bfaeca7ff34a" />

## Requirements

- Node.js 22.19 or newer.
- An HTTPS endpoint serving dashboard snapshots, or direct access to a UniFi console.

## Read from a snapshot store

Use the snapshot prefix as the API root. The dashboard uses unsigned HTTPS GET
requests and requires no UniFi or S3 credentials in this mode.

```console
npm ci
npm start -- --api-root=https://s3.example-tailnet.ts.net/dashboard-data
```

The store serves the UniFi JSON response at each original path under the prefix.

- `/proxy/network/api/s/default/stat/health`
- `/proxy/network/api/s/default/stat/device`
- `/proxy/network/v2/api/site/default/clients/active`
- `/proxy/network/api/s/default/stat/report/monthly.site`

The collector publishes the monthly POST response at the last path so the dashboard
can read it with GET. The dashboard polls every second and uses the health object's
`Last-Modified` time for chart samples when available.

## Connect directly to UniFi

For direct access, the dashboard also requires:

- A UniFi OS Console or Gateway running the Site Manager API.
- A valid Site Manager API key stored in `config.json` at the project root.
- Local network access to the UniFi gateway (the app will auto-discover the default gateway IP).

### Configuration

Configuration values are merged in the following order (later sources override earlier ones):

1. Built-in defaults (`site="default"`, `verifySsl=false`).
2. Project-local `config.json` (optional).
3. User-level config `~/.dream-dashboard.json` (optional).
4. CLI flags (e.g. `--api-key=...`, `--gateway=...`).

Create or edit whichever file suits your workflow (local or `~/.dream-dashboard.json`). Example content:

```json
{
  "apiKey": "YOUR_UNIFI_API_KEY",
  "site": "default",
  "gateway": null,
  "verifySsl": false
}
```

- `apiKey` *(required)* – UniFi Site Manager API key.
- `site` *(optional)* – Site identifier, defaults to `default`.
- `gateway` *(optional)* – Override the auto-discovered gateway IP.
- `verifySsl` *(optional)* – Set `true` if the gateway presents a trusted certificate.

CLI overrides use the same keys in kebab- or camel-case form. Examples:

```console
npm start -- --api-key=YOUR_KEY --gateway=192.168.1.1
node dashboard.mjs --site=prod --verify-ssl=true
```

### Run via `npx`

```console
npx dream-dashboard --api-key=YOUR_KEY
```

### Install & Run

```console
npm install
npm start
```

The dashboard polls the UniFi Network Application every second (mainly `/proxy/network/api/s/<site>/stat/health`) and draws:

- Gateway summary with live download/upload rates, WAN IP, uptime, and monthly usage.
- UniFi device inventory (switches, APs, gateway, etc.).
- Latency timeline (when reported by the API).
- Throughput line chart (download vs upload in Mbps).
- Active client leaderboard with running totals.
- Event log for successful updates and any API errors.

## Notes

- Metrics and topology data are fetched with the UniFi Site Manager API (`/proxy/network/api/s/<site>/stat/health`, `/stat/device`, and `/clients/active`).
- Direct mode accepts self-signed certificates by default. Set `verifySsl` to `true` to enforce TLS validation.
- Ensure the API key has permissions to read health, device, and client information for the selected site.
