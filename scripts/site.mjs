// GitHub Pages için _site klasörünü hazırlar: demo ana sayfa olur, kütüphane yanında durur.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const yol = (p) => new URL(`../${p}`, import.meta.url);
rmSync(yol('_site'), { recursive: true, force: true });
mkdirSync(yol('_site'));
cpSync(yol('dist'), yol('_site/dist'), { recursive: true });
writeFileSync(yol('_site/index.html'), readFileSync(yol('demo/index.html'), 'utf8').replaceAll('../dist/', './dist/'));
