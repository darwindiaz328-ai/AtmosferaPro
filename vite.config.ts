import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const keyPath = path.resolve(__dirname, '.certs/dev-key.pem');
const certPath = path.resolve(__dirname, '.certs/dev-cert.pem');
const hasLocalCert = fs.existsSync(keyPath) && fs.existsSync(certPath);

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    ...(hasLocalCert
      ? {
          https: {
            key: fs.readFileSync(keyPath),
            cert: fs.readFileSync(certPath),
          },
        }
      : {}),
  },
});
