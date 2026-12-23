import { createReadStream, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { connect } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';
import { createGzip } from 'node:zlib';

const root = resolve(process.argv[2] ?? 'dist/apps/hmi/browser');
const port = Number(process.argv[3] ?? 4300);
const host = '127.0.0.1';
const scada = new URL(process.env.SCADA_URL ?? 'http://localhost:5059');
const lab = new URL(process.env.LAB_URL ?? 'http://localhost:5061');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
const compressible = new Set(['.html', '.js', '.css', '.json', '.svg']);

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function pathOf(request) {
  return decodeURIComponent(new URL(request.url ?? '/', `http://${host}`).pathname);
}

/** The same prefixes as proxy.conf.json: without them SignalR negotiate would get index.html. */
function isScada(path) {
  return /^\/(api|hubs)(\/|$)/.test(path);
}

/** The Lab service is a process of its own (ADR-0035). */
function upstreamOf(path) {
  return /^\/api\/v1\/lab(\/|$)/.test(path) ? lab : scada;
}

function proxy(request, response) {
  const target = upstreamOf(pathOf(request));
  const upstream = httpRequest(
    {
      hostname: target.hostname,
      port: target.port,
      path: request.url,
      method: request.method,
      headers: { ...request.headers, host: target.host },
    },
    (answer) => {
      response.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(response);
    },
  );

  upstream.on('error', () => {
    if (!response.headersSent) response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(`Not reachable: ${target.origin}`);
  });

  request.pipe(upstream);
}

function serveFile(request, response) {
  const requested = resolve(join(root, pathOf(request)));
  // A path outside the build folder, or one that is not a file, gets the app: the Angular router handles it.
  const file = requested.startsWith(root + sep) && isFile(requested) ? requested : join(root, 'index.html');

  const extension = extname(file);
  const gzip = compressible.has(extension) && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '');
  response.writeHead(200, {
    'Content-Type': types[extension] ?? 'application/octet-stream',
    ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
  });
  const stream = createReadStream(file);
  (gzip ? stream.pipe(createGzip()) : stream).pipe(response);
}

if (!isFile(join(root, 'index.html'))) {
  console.error(`No index.html in ${root}. Run "pnpm build" first.`);
  process.exit(1);
}

const server = createServer((request, response) =>
  isScada(pathOf(request)) ? proxy(request, response) : serveFile(request, response),
);

// SignalR upgrades /hubs/... to a WebSocket: replay the request to the SCADA, then pipe both sockets.
server.on('upgrade', (request, socket, head) => {
  if (!isScada(pathOf(request))) return socket.destroy();

  const upstream = connect(Number(scada.port), scada.hostname, () => {
    const headers = [];

    for (let i = 0; i < request.rawHeaders.length; i += 2) {
      const name = request.rawHeaders[i];
      headers.push(`${name}: ${name.toLowerCase() === 'host' ? scada.host : request.rawHeaders[i + 1]}`);
    }

    upstream.write(`${request.method} ${request.url} HTTP/${request.httpVersion}\r\n${headers.join('\r\n')}\r\n\r\n`);
    upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });

  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

server.listen(port, host, () =>
  console.log(`Serving ${root} on http://${host}:${port}/, /api and /hubs → ${scada.origin} (Ctrl+C to stop)`),
);
