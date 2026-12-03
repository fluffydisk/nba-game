# Local browser regression checks

The gameplay check invokes the official Playwright MCP server through the MCP SDK. It tests the site with the real local API and catalog. The script refuses remote frontend origins. Run it from the repository root with the usual local frontend and API running. Use an isolated local API for built or emulated sites too.

```sh
npm install --prefix /tmp/hoopknowledge-mcp @playwright/mcp@0.0.86 @modelcontextprotocol/sdk
CHROMIUM_PATH=/usr/bin/chromium node docs/redesign/qa/gameplay.mjs
```

Set `CHROMIUM_PATH` for a preinstalled Chromium, or leave it unset to use Playwright's browser installation. `MCP_TOOLS_DIR` can point at an alternate directory with those dependencies installed. `HOOPKNOWLEDGE_TEST_ORIGIN` defaults to the Vite development server. `HOOPKNOWLEDGE_SCREENSHOT_DIR` sets the repository-relative output directory for screenshots, defaulting to `docs/redesign/review/local-qa`. `MCP_OUTPUT_DIR` sets the tool's automatic output directory.

Run `node docs/redesign/qa/hosting.mjs` with the same environment variables against the Firebase Hosting emulator. It defaults to port 5000 and checks layout, aliases, legal pages, all team routes, a local request failure and keyboard navigation. The emulator checks use a compiled frontend with a local API origin. The production build continues to use its original API origin.
