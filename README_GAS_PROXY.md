Google Apps Script Proxy for Google Directions API

Purpose

- Provide a server-side endpoint that calls Google Directions API using a server-stored API key, so the client does not expose the key.

Steps to deploy

1. Open: https://script.google.com
2. Create a new project and paste the contents of `gas_proxy.gs` into the editor.
3. In the Apps Script project, open Project Settings -> Script properties, add a property:
   - Key: `GMAPS_API_KEY`
   - Value: your Google Maps Server API key
4. Deploy the script:
   - Click Deploy -> New deployment -> Select "Web app"
   - Set "Execute as" to: Me
   - Set "Who has access" to: Anyone
   - Deploy and copy the Web App URL.
5. In your local project, edit `config.js` and set `GAS_API_URL` to the deployed Web App URL.

Client usage

- The client (`ui.js`) will automatically call the proxy endpoint when no client-side API key is configured.
- The proxy expects POST JSON: `{ action: 'directions', origin: '...', destination: '...' }` and returns JSON:
  - success: `{ status: 'success', distance_km: 12.3, duration_text: '18 mins', raw: {...} }`
  - error: `{ status: 'error', message: '...' }`

Security note

- Restrict the API key in Google Cloud Console to only allow the Directions API and optionally whitelist the Apps Script project's IPs (Apps Script uses dynamic IPs; consider restricting by referrer or using server-to-server credentials if needed).
