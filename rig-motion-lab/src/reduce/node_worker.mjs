import { parentPort } from 'worker_threads'; import { serve } from './pool.mjs';
const f = serve(m => parentPort.postMessage(m)); parentPort.on('message', f);
