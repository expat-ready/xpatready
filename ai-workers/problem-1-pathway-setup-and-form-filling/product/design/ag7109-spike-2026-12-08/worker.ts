// AG7109-0 spike only (not app code): the engine's own browser worker, unchanged (packages/xfa-engine, worker entry).
import { serveFormSession } from '@engine/worker/index.js';
serveFormSession(self as any, {});
