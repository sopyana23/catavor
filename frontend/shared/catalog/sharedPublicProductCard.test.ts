import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const cardSource = fs.readFileSync(path.join(currentDir, 'SharedPublicProductCard.tsx'), 'utf8');
const cardCss = fs.readFileSync(path.join(currentDir, 'publicProductCard.css'), 'utf8');

test('SharedPublicProductCard gates Tanpa Foto fallback strictly on missing/broken image and shows skeleton while loading', () => {
  assert.match(cardSource, /const \[imgLoaded, setImgLoaded\] = useState<boolean>\(false\)/);
  assert.match(cardSource, /\{\(imgHidden \|\| !imgSrc\) \? \([\s\S]*?<span>Tanpa Foto<\/span>[\s\S]*?\) : \(\s*!imgLoaded && <div className="catavor-product-card__skeleton"/);
  assert.match(cardSource, /onLoad=\{\(\) => setImgLoaded\(true\)\}/);
  assert.match(cardCss, /\.catavor-product-card__skeleton/);
});
