---
name: hmi-routing
description: Routes and lazy layouts.
---

# hmi-routing

Check app.routes.ts and the nearest *.routes.ts. Use describeScreen and route.texts.ts for top-level metadata. Never write a screen path as a string in a route, template or component: routes take SCREEN_PATHS and links take screenLink() from core/navigation. The names of query parameters another screen writes are there too. Export only routes from the feature entry point and use loadChildren. Load layouts by consumer. Verify direct URLs, redirects and page titles. Inspect chunks with pnpm check:agents --build.
