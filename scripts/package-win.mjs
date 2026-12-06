import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distIndexPath = path.join(projectRoot, 'dist', 'index.html');
const outDir = path.join(projectRoot, 'release-windows');

if (!fs.existsSync(distIndexPath)) {
  console.error('Error: dist/index.html does not exist. Run "npm run build" before packaging.');
  process.exit(1);
}

console.log('Packaging MG TRAVELS Windows desktop application...');

const appPaths = await packager({
  dir: projectRoot,
  name: 'MG-TRAVELS',
  executableName: 'MG-TRAVELS',
  platform: 'win32',
  arch: 'x64',
  out: outDir,
  overwrite: true,
  asar: true,
  prune: false,
  icon: path.join(projectRoot, 'electron', 'icon.ico'),
  appVersion: '1.0.0',
  buildVersion: '1.0.0',
  ignore: (filePath) => {
    if (!filePath || filePath === '/') return false;
    if (filePath === '/package.json') return false;
    if (filePath === '/electron' || filePath.startsWith('/electron/')) return false;
    if (filePath === '/dist' || filePath.startsWith('/dist/')) return false;
    return true;
  },
  win32metadata: {
    CompanyName: 'MG TRAVELS',
    FileDescription: 'MG TRAVELS - Car Booking Management System',
    ProductName: 'MG TRAVELS',
    InternalName: 'MG-TRAVELS',
    OriginalFilename: 'MG-TRAVELS.exe',
  },
});

console.log('Windows package generated at:', appPaths.join(', '));
