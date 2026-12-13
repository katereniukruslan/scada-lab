# Hosting options

Prices checked in December 2026; in 2026 hosting and hardware became noticeably more expensive because of the memory shortage, so recheck before buying. Provider prices are without VAT (+23% for an individual in Poland).

Not urgent: nothing is needed until the walking skeleton is ready.

| Option | Price | For what | Notes |
| --- | --- | --- | --- |
| GitHub Pages / Azure Static Web Apps | 0 | Replay-mode public demo | Static only: `ng build --base-href /repo/`, `404.html` for routing; data from a recorded file (`ReplayTelemetryStream`) |
| Own laptop / Mac with OrbStack | 0 | The full system in live demos | `docker compose up` |
| Oracle Cloud Always Free | 0 | Live environment | ARM (2 OCPU / 12 GB); sign-up is fickle, idle machines may be reclaimed; arm64 images |
| Contabo Cloud VPS 10 | ~€4.40/month for the first term (€5.50 renewal), 12 months without a setup fee | Live environment if Oracle does not work out | 4 vCPU / 8 GB / 75 GB NVMe; modest performance |
| Hetzner CX23 | €5.49 + €0.50 IPv4 | Live environment | Good, but the cheap plans are often unavailable to new customers |
| OVHcloud VPS-1 | €6.49 | Live environment | Reliable, more expensive than needed |
| At home: Raspberry Pi 5 (4 GB is enough) or a used mini PC | One-off; the Pi 5 got much more expensive | Edge story, home lab | NVMe instead of microSD, active cooler, 27 W supply; exposed through Cloudflare Tunnel or Tailscale Funnel |
| Azure (free account) | $200 credit for 30 days + 12 months of free services | A learning sandbox, not a permanent environment | Container Apps: 180,000 vCPU-s/month free, but the simulator runs constantly and does not scale to zero; set up a budget alert straight away |

## Rules for any public environment

- Only HTTPS is exposed (better: Cloudflare Tunnel — no open ports at all, a `cloudflared` service in compose).
- Modbus and IEC 104 only in internal Docker networks (ADR-0005). Published Docker ports bypass ufw.
- Public mode is view-only (NFR-06).

## Building images

Multi-architecture images (amd64 + arm64) with `docker buildx` in GitHub Actions, published to GHCR — suitable for both Oracle ARM and the Raspberry Pi.
