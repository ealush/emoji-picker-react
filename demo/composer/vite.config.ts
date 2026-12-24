// The server binds to loopback only. 4250 is the demo, 4251 the tests.
export default {
  server: { host: '127.0.0.1', port: 4250, strictPort: true },
  preview: { host: '127.0.0.1', port: 4250, strictPort: true },
  build: { chunkSizeWarningLimit: 700 },
};
