---
name: hmi-routing
description: Routes and lazy layouts.
---

# hmi-routing

Check app.routes.ts and the nearest *.routes.ts. Use describeScreen and route.texts.ts for top-level metadata. Export only routes from the feature entry point and use loadChildren. Load layouts by consumer. Verify direct URLs, redirects and page titles. Inspect chunks with pnpm check:agents --build.
