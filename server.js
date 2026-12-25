const express = require('express');
const path = require('path');

const app = express();

// In the AI Studio dev sandbox, Nginx proxies external port 8080 to internal port 3000.
// In Cloud Run production deployment, Cloud Run injects process.env.PORT (typically 8080) and expects direct listening.
const isDevSandbox = Boolean(process.env.NGINX_PORT || process.env.CONTROL_PLANE_PORT);
const PORT = isDevSandbox
  ? (process.env.DEFAULT_APP_PORT ? parseInt(process.env.DEFAULT_APP_PORT, 10) : 3000)
  : (process.env.PORT ? parseInt(process.env.PORT, 10) : 8080);
const HOST = '0.0.0.0';

// Health check endpoints for Cloud Run, Kubernetes, and App Engine probes
app.get(['/api/health', '/healthz', '/_ah/health'], (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// Portraits. On Vercel the public folder is served by the CDN before reaching this app
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '7d' }));

// Serve static assets from project root
app.use(express.static(__dirname, {
  index: 'index.html',
  maxAge: '1h'
}));

// Fallback to index.html for client-side routing
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Primary listener
const server = app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT} (sandbox: ${isDevSandbox})`);
});

// In production, if PORT is not 3000, also bind port 3000 as secondary fallback if free
if (!isDevSandbox && PORT !== 3000) {
  try {
    const secondaryServer = app.listen(3000, HOST, () => {
      console.log(`Secondary fallback listener active on http://${HOST}:3000`);
    });
    secondaryServer.on('error', () => {
      // Non-critical if port 3000 is occupied
    });
  } catch (err) {
    // Ignore secondary binding errors
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
  });
});
