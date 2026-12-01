import net from 'node:net';
import dns from 'node:dns';
import { appendFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const evidence = fileURLToPath(new URL('../.local/qa/', import.meta.url));
mkdirSync(evidence, { recursive: true });
const local = host => !host || ['localhost','127.0.0.1','::1','[::1]'].includes(String(host).toLowerCase());
function denied(host) {
  appendFileSync(`${evidence}/offline-denials.ndjson`, JSON.stringify({ time: new Date().toISOString(), host: String(host), code: 'OFFLINE_NONLOCAL_DENIED' })+'\n');
  return Object.assign(new Error('Offline rehearsal blocks non-local networking.'), { code: 'OFFLINE_NONLOCAL_DENIED' });
}
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function(...args) {
  let options = args[0];
  if (Array.isArray(options)) options = options[0];
  const isPipe = typeof options === 'string' || options?.path;
  const host = typeof options === 'object' ? options.host : typeof args[1] === 'string' ? args[1] : undefined;
  if (!isPipe && !local(host)) throw denied(host);
  return connect.apply(this,args);
};
const lookup = dns.lookup;
dns.lookup = function(host,...args) { if (!local(host)) { const cb = args.at(-1); if(typeof cb==='function'){queueMicrotask(()=>cb(denied(host)));return;} throw denied(host); } return lookup.call(this,host,...args); };
const promiseLookup = dns.promises.lookup;
dns.promises.lookup = async function(host,...args) { if(!local(host))throw denied(host);return promiseLookup.call(this,host,...args); };
