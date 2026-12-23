#!/usr/bin/env node
// Watches the telemetry hub and prints every message, to see SignalR without a frontend.
// Node 22+, no packages: the built-in WebSocket speaks the SignalR JSON protocol by hand.
//
//   node scripts/hub-watch.mjs                       # ws://localhost:5059/hubs/telemetry
//   node scripts/hub-watch.mjs ws://localhost:5059/hubs/telemetry --raw   # also print the frames as they arrive
//
// The protocol, in short (SignalR hub protocol, JSON):
//   1. The client opens a WebSocket and sends the handshake {"protocol":"json","version":1}.
//   2. The server answers {} — an empty object means the handshake succeeded.
//   3. Every message is a JSON object ended by the record separator 0x1E; one frame may carry several.
//   4. type 1 = invocation: the server calls a client method, {"type":1,"target":"TagChanged","arguments":[...]}.
//      type 6 = ping. type 7 = close, with an error if the server closed the connection.
//   5. Both sides send pings; a client that is silent for 30 s is dropped by the server, so this script pings every 15 s.

const RS = '\x1e';
const args = process.argv.slice(2);
const raw = args.includes('--raw');
const url = args.find((a) => !a.startsWith('--')) ?? 'ws://localhost:5059/hubs/telemetry';

const socket = new WebSocket(url);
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
    console.error(`${time()}  cannot connect to ${url}: is the SCADA running?`);
});

function show(message) {
    switch (message.type) {
        case 1: {
            const [payload] = message.arguments;
            if (message.target === 'TagChanged') {
                const { sequence, tag } = payload;
                const value = tag.value === null ? 'no value' : `${tag.value} ${tag.unit}`;
                console.log(`${time()}  #${sequence}  ${tag.name} = ${value}, ${tag.quality} (${tag.reason}), from ${tag.source} at ${tag.sourceTimestamp ?? '-'}`);
            } else {
                console.log(`${time()}  ${message.target} ${JSON.stringify(message.arguments)}`);
            }
            break;
        }
        case 6:
            break; // Ping from the server: the connection is alive.
        case 7:
            console.log(`${time()}  server closed the connection${message.error ? `: ${message.error}` : ''}`);
            break;
        default:
            console.log(`${time()}  type ${message.type} ${JSON.stringify(message)}`);
    }
}
