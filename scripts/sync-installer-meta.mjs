import fs from 'fs';

const rootPkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const version = String(rootPkg.version || '2.10.0').trim();
const rawUrl = String(process.env.INSTALLER_APP_URL || 'https://tin-moi-24h.vercel.app').trim();
const appUrl = /^https:\/\//i.test(rawUrl) ? rawUrl.replace(/\/+$/, '') : 'https://tin-moi-24h.vercel.app';
const appHost = new URL(appUrl).hostname;

// 1. Sync desktop/package.json
if (fs.existsSync('desktop/package.json')) {
  const deskPkg = JSON.parse(fs.readFileSync('desktop/package.json', 'utf8'));
  deskPkg.version = version;
  fs.writeFileSync('desktop/package.json', `${JSON.stringify(deskPkg, null, 2)}\n`);
}

// 2. Sync desktop/main.cjs default URL
if (fs.existsSync('desktop/main.cjs')) {
  const mainSrc = fs.readFileSync('desktop/main.cjs', 'utf8');
  const updated = mainSrc.replace(
    /const APP_URL = \(process\.env\.TINMOI24_APP_URL \|\| ['"][^'"]+['"]\)/,
    `const APP_URL = (process.env.TINMOI24_APP_URL || ${JSON.stringify(appUrl)})`
  );
  fs.writeFileSync('desktop/main.cjs', updated);
}

// 3. Sync mobile/package.json & mobile/capacitor.config.json
if (fs.existsSync('mobile/package.json')) {
  const mobPkg = JSON.parse(fs.readFileSync('mobile/package.json', 'utf8'));
  mobPkg.version = version;
  fs.writeFileSync('mobile/package.json', `${JSON.stringify(mobPkg, null, 2)}\n`);
}

if (fs.existsSync('mobile/capacitor.config.json')) {
  const capCfg = JSON.parse(fs.readFileSync('mobile/capacitor.config.json', 'utf8'));
  capCfg.server = capCfg.server || {};
  capCfg.server.url = appUrl;
  capCfg.server.allowNavigation = Array.from(
    new Set([appHost, '*.firebaseapp.com', 'accounts.google.com'])
  );
  fs.writeFileSync('mobile/capacitor.config.json', `${JSON.stringify(capCfg, null, 2)}\n`);
}

console.log(`Synced installer metadata -> version=${version}, url=${appUrl}`);
