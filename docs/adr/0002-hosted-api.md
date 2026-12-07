# The hosted API is the one exception to "packages, never services"

The Florida rules ship as an npm package and an MCP server anyone can run (PRINCIPLES.md). Businesses also want a hosted
API they can call without running anything, and that is what they pay for first, so Lanai runs one hosted API with
metered keys. It wraps the same package: no rule exists only on the server.

## Considered options

- Package and MCP only: no recurring revenue from businesses that will not self-host.
- Hosted only: breaks the ecosystem principle and locks the rules behind a service.
