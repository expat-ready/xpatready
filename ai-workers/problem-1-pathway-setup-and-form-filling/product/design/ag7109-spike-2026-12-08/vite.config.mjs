// AG7109-0 spike only. ROOT is the repository; the engine is built first (packages/xfa-engine: npm ci --legacy-peer-deps, npm run build).
const ROOT = process.env.ROOT;
export default {
  resolve: { alias: { '@engine': `${ROOT}/packages/xfa-engine/dist` } },
  server: { port: Number(process.env.SPIKE_PORT ?? 5199), strictPort: true, fs: { allow: [`${ROOT}/packages/xfa-engine`, '.'] } },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@jitl/quickjs-wasmfile-release-sync'] },
};
