#!/usr/bin/env node
// Watches the telemetry hub and prints every message, to see SignalR without a frontend.
// Node 22+, no packages: the built-in WebSocket speaks the SignalR JSON protocol by hand.
//
//   node scripts/hub-watch.mjs                       # ws://localhost:5059/hubs/telemetry
//   node scripts/hub-watch.mjs ws://localhost:5059/hubs/telemetry --raw   # also print the frames as they arrive
//   node scripts/hub-watch.mjs --topic=WTG03         # only the tags of one device; the default topic is "all"
//
// The hub is closed without a login (ADR-0044): this uses the session of `scripts/api.sh login <login>`.
//
// The protocol, in short (SignalR hub protocol, JSON):
//   1. The client opens a WebSocket and sends the handshake {"protocol":"json","version":1}.
//   2. The server answers {} — an empty object means the handshake succeeded.
//   3. Every message is a JSON object ended by the record separator 0x1E; one frame may carry several.
//   4. type 1 = invocation: the server calls a client method, {"type":1,"target":"TagsChanged","arguments":[...]}.
//      type 3 = completion: the answer to our own call of Subscribe. type 6 = ping. type 7 = close, with an error if the server closed the connection.
//   5. Both sides send pings; a client that is silent for 30 s is dropped by the server, so this script pings every 15 s.

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';

const RS = '\x1e';
const args = process.argv.slice(2);
const raw = args.includes('--raw');
const topic = args.find((a) => a.startsWith('--topic='))?.slice('--topic='.length) ?? 'all';
const url = args.find((a) => !a.startsWith('--')) ?? 'ws://localhost:5059/hubs/telemetry';

// `headers` is an extra of Node: a browser sends the cookie by itself and lets no script set it.
const socket = new WebSocket(url, { headers: { cookie: sessionCookie() } });
let handshakeDone = false;
let ping;

const time = () => new Date().toISOString().slice(11, 23);

socket.addEventListener('open', () => {
    console.log(`${time()}  connected to ${url}`);
    socket.send(JSON.stringify({ protocol: 'json', version: 1 }) + RS);
    ping = setInterval(() => socket.send(JSON.stringify({ type: 6 }) + RS), 15_000);
});

socket.addEventListener('message', (event) => {
    if (raw) {
        console.log(`${time()}  raw  ${JSON.stringify(String(event.data))}`);
    }
    for (const record of String(event.data).split(RS).filter(Boolean)) {
        const message = JSON.parse(record);
        if (!handshakeDone) {
            handshakeDone = true;
            console.log(`${time()}  handshake ${message.error ? `failed: ${message.error}` : 'ok'}`);
            // An invocation with an id: the server answers it with a completion, type 3.
            socket.send(JSON.stringify({ type: 1, invocationId: '1', target: 'Subscribe', arguments: [topic] }) + RS);
            continue;
        }
        show(message);
    }
});

socket.addEventListener('close', (event) => {
    clearInterval(ping);
    console.log(`${time()}  closed (${event.code}${event.reason ? `, ${event.reason}` : ''})`);
});

socket.addEventListener('error', () => {
    console.error(`${time()}  cannot connect to ${url}: is the SCADA running, and is the session alive (scripts/api.sh login <login>)?`);
});

/** The cookie that curl keeps for scripts/api.sh: tab-separated fields, the name and the value last. */
function sessionCookie() {
    const file = process.env.SCADA_SESSION ?? `${process.env.XDG_CACHE_HOME ?? `${homedir()}/.cache`}/scada-lab/session`;
    try {
        const fields = readFileSync(file, 'utf8').split('\n').map((line) => line.split('\t'));
        const cookie = fields.find((line) => line[5] === '__Host-scada-session');
        if (cookie) return `${cookie[5]}=${cookie[6]}`;
    } catch {
        // No file: the same as no session.
    }
    console.error('Not logged in: scripts/api.sh login <login>');
    process.exit(1);
}

function show(message) {
    switch (message.type) {
        case 1: {
            const [payload] = message.arguments;
            if (message.target === 'TagsChanged') {
                const { previous, sequence, changes } = payload;
                console.log(`${time()}  #${previous} → #${sequence}  tags: ${changes.length}`);
                for (const tag of changes) {
                    const value = tag.value === null ? 'no value' : `${tag.value} ${tag.unit}`;
                    console.log(`    ${tag.name} = ${value}, ${tag.quality} (${tag.reason}), from ${tag.source} at ${tag.sourceTimestamp ?? '-'}`);
                }
            } else {
                console.log(`${time()}  ${message.target} ${JSON.stringify(message.arguments)}`);
            }
            break;
        }
        case 3:
            console.log(`${time()}  subscribe to ${topic}: ${message.error ?? 'ok'}`);
            break;
        case 6:
            break; // Ping from the server: the connection is alive.
        case 7:
            console.log(`${time()}  server closed the connection${message.error ? `: ${message.error}` : ''}`);
            break;
        default:
            console.log(`${time()}  type ${message.type} ${JSON.stringify(message)}`);
    }
}
