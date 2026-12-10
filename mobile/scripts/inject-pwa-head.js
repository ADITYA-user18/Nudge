const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
if (!fs.existsSync(indexPath)) {
  console.warn('dist/index.html not found, skipping PWA head injection.');
  process.exit(0);
}

let html = fs.readFileSync(indexPath, 'utf8');
const pwaMeta = `
    <meta name="theme-color" content="#635BFF" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Nudge" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />`;

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `${pwaMeta}\n  </head>`);
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('Injected PWA meta tags and manifest into dist/index.html.');
}
