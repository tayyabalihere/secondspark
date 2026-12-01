import { mkdirSync, writeFileSync } from 'node:fs';
const directory = new URL('../.local/', import.meta.url);
mkdirSync(directory, { recursive: true });
writeFileSync(new URL('stop', directory), 'stop');
console.log('Shutdown requested. Wait for the running terminal to exit before restarting.');
