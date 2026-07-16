import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');
const webroot = join(root, 'webroot');

rmSync(webroot, { recursive: true, force: true });
mkdirSync(webroot, { recursive: true });
cpSync(dist, webroot, { recursive: true });

console.log('Ready to deploy: copy webroot/ to the ampcustech server document root');
