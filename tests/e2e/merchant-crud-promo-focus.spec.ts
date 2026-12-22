import { test, expect, type Page } from '@playwright/test';
import zlib from 'node:zlib';

/**
 * Regresi E2E lintas Desktop, Tablet, dan Mobile untuk:
 * 1. Hidrasi deep-link edit URL `?action=edit&id=...` di Desktop & Tablet.
 * 2. Alur Mobile Merchant `Detail -> Edit Data` (`canManageDetailItem` + `crudImageFocus` state).
 * 3. Fitur Focal Point Editor (interaktif & preset, inline anti-stacked modal di Mobile `>= 44px`),
 *    Harga Coret Promo (`compare_at_price`), dan Item Unggulan (`is_featured`).
 *
 * Prasyarat: server live + kredensial uji `CATAVOR_ADMIN_EMAIL` / `CATAVOR_ADMIN_PASSWORD` (mis. `go run ./cmd/seed-e2e`).
 */
const EMAIL = process.env.CATAVOR_ADMIN_EMAIL || '';
const PASSWORD = process.env.CATAVOR_ADMIN_PASSWORD || '';

function createSamplePngBuffer(width = 120, height = 120): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer): number => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const rowSize = 1 + width * 4;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const p = rowStart + 1 + x * 4;
      raw[p] = (x * 2) % 255;
      raw[p + 1] = 140;
      raw[p + 2] = (y * 2) % 255;
      raw[p + 3] = 255;
    }
  }
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

async function authenticateMerchant(page: Page): Promise<{ slug: string; origin: string }> {
  const origin = new URL(process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:8000').origin;
  const loginRes = await page.request.post('/api/auth/login', {
    headers: { Origin: origin },
    data: { email: EMAIL, password: PASSWORD },
  });
  expect(loginRes.status(), 'merchant login harus 200').toBe(200);
  const loginJson = await loginRes.json();
  expect(loginJson.authenticated).toBe(true);

  const storesRes = await page.request.get('/api/user/stores');
  expect(storesRes.ok(), 'daftar toko merchant harus berhasil diambil').toBe(true);
  const storesJson = await storesRes.json();
  const storeList = storesJson.stores || storesJson.data || [];
  const slug = Array.isArray(storeList) && storeList.length > 0 ? String(storeList[0].slug || '') : '';
  expect(slug, 'user uji wajib memiliki minimal 1 toko').not.toBe('');

  await page.addInitScript((user) => {
    try {
      localStorage.setItem('catavor_session_active', '1');
      localStorage.setItem('catavor_user', JSON.stringify(user));
    } catch {}
  }, loginJson.user);

  return { slug, origin };
}

// A fresh E2E merchant has no phone yet. Exercise the same required field on all devices.
async function fillMissingStoreWhatsApp(page: Page, slug: string) {
  const input = page.locator('input[type="tel"][placeholder*="812"]:visible');
  if (await input.count() && !(await input.inputValue()).trim()) {
    expect(slug, 'Only populate the synthetic test store').toBe('e2e-store');
    await input.fill('81234567890');
  }
}

async function createSeedProductViaApi(
  page: Page,
  opts: { slug: string; origin: string; name: string; initialFocus: string }
): Promise<number> {
  const uploadRes = await page.request.post(`/api/storage/upload?category=products&slug=${encodeURIComponent(opts.slug)}`, {
    headers: { Origin: opts.origin, 'X-Store-Slug': opts.slug },
    multipart: {
      image: {
        name: 'e2e-regression.png',
        mimeType: 'image/png',
        buffer: createSamplePngBuffer(),
      },
    },
  });
  expect(uploadRes.ok(), 'upload foto produk fixture harus berhasil').toBe(true);
  const uploadJson = await uploadRes.json();
  const imageUrl = String(uploadJson.url || '');
  expect(imageUrl).not.toBe('');

  const createRes = await page.request.post('/api/products', {
    headers: { Origin: opts.origin, 'X-Store-Slug': opts.slug },
    data: {
      name: opts.name,
      class: 'Pakaian & Fashion',
      product_type: 'physical',
      conservation_status: 'Tersedia',
      price: 180000,
      compare_at_price: 300000,
      is_featured: true,
      is_active: true,
      is_shipping_available: true,
      min_order: 1,
      description: 'Fixture regresi E2E harga coret & titik fokus.',
      image_url: imageUrl,
      gallery_images: [imageUrl],
      image_focus: [opts.initialFocus],
      attributes: { condition: 'Baru', weight: 350, weight_unit: 'gram' },
      detailed_info: {
        images: [imageUrl],
        image_focus: [opts.initialFocus],
        conservation_status: 'Tersedia',
      },
    },
  });
  expect(createRes.ok(), `buat produk fixture harus ok (${createRes.status()})`).toBe(true);
  const createJson = await createRes.json();
  const id = Number(createJson?.data?.id || createJson?.id || 0);
  expect(id, 'ID produk fixture harus valid').toBeGreaterThan(0);
  return id;
}

test.describe('Regresi CRUD Promo, Unggulan, Focal Point & Deep-Link Edit', () => {
  test('Mobile: melipat jadwal dan menandai hari tutup mempertahankan jam serta visibilitas etalase', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile' || !EMAIL || !PASSWORD);
    const { slug } = await authenticateMerchant(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(`/${slug}/admin/settings/contact`);
    const hours = page.locator('.contact-hours');
    const visibility = hours.getByRole('switch');
    const initial = await visibility.isChecked();
    const week = hours.locator('summary');
    await week.click();
    await hours.getByRole('button', { name: /Senin/ }).click();
    const closed = hours.getByRole('checkbox', { name: 'Tutup sepanjang hari' });
    const opening = hours.getByLabel('Jam buka Senin');
    await closed.uncheck();
    await opening.fill('09:30');
    const closing = hours.getByLabel('Jam tutup Senin');
    await expect(closing).toBeVisible();
    expect((await closing.boundingBox())?.y).toEqual((await opening.boundingBox())?.y);
    await closed.check();
    await expect(opening).toBeHidden();
    await closed.uncheck();
    await week.click();
    await expect(opening).toBeHidden();
    await week.click();
    await expect(opening).toHaveValue('09:30');
    await expect(visibility).toBeChecked({ checked: initial });
  });

  test('Mobile: kontak WhatsApp baru tetap bisa diedit sebelum disimpan', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile' || !EMAIL || !PASSWORD);
    const { slug } = await authenticateMerchant(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(`/${slug}/admin/settings`);
    const contactMenu = page.getByText('Kontak & Saluran Resmi', { exact: true });
    await expect(contactMenu).toBeVisible();
    const back = page.locator('.merchant-title-bar [data-back]');
    await expect(back).toHaveCount(0);
    await contactMenu.click();
    await expect(back).toBeVisible();
    const entries = page.locator('.contact-entry');
    const initial = await entries.count();
    await page.getByRole('button', { name: 'Tambah nomor WhatsApp' }).click();
    await expect(entries).toHaveCount(initial + 1);
    const phone = entries.last().locator('input[type=tel]');
    await expect(phone).toBeFocused();
    await phone.fill('081234567890');
    await expect(phone).toHaveValue('0812 3456 7890');
    await phone.fill('+6281234567890');
    await expect(phone).toHaveValue('+62 812 3456 7890');
    // Select immediately after an edit, then replace after the next paint.
    await phone.evaluate((input: HTMLInputElement) => {
      // React handles the edit at its root before the event reaches document.
      document.addEventListener('input', () => input.select(), { once: true });
    });
    await phone.fill('081234567890');
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
    await page.keyboard.insertText('+6289876543210');
    await expect(phone).toHaveValue('+62 898 7654 3210');
    await phone.clear();
    await expect(entries).toHaveCount(initial + 1);
    await entries.last().locator('.contact-remove').click();
    await expect(entries).toHaveCount(initial);
  });

  test('Mobile: editor visual mempertahankan format dan isi saat kembali dari layar penuh', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile' || !EMAIL || !PASSWORD);
    const { slug } = await authenticateMerchant(page);
    await page.setViewportSize({ width: 320, height: 660 });
    await page.goto(`/${slug}/admin/items`);
    const add = page.getByRole('button', { name: /^Tambah item( pertama)?$/i });
    await expect(add).toHaveCount(1);
    await expect(page.locator('.merchant-title-bar [data-back]')).toHaveCount(0);
    await add.click();
    await page.getByRole('button', { name: /Barang Fisik/ }).first().click();
    const field = page.locator('[data-field-key="description"]').filter({ has: page.locator('.rich-editor-footer') }).last();
    const editor = field.getByRole('textbox');
    await editor.fill('Tas kanvas');
    await editor.press('ControlOrMeta+a');
    await field.getByRole('button', { name: 'Tebal', exact: true }).click();
    await field.getByRole('button', { name: 'Miring', exact: true }).click();
    await field.getByRole('button', { name: 'Pratinjau' }).click();
    await expect(field.locator('.rich-rendered')).toHaveText('Tas kanvas');
    await expect(field.locator('.rich-rendered strong em')).toHaveText('Tas kanvas');
    await field.getByRole('button', { name: 'Edit teks' }).click();
    await field.getByRole('button', { name: 'Layar penuh' }).click();
    const fullscreen = page.locator('#rich-textarea-fullscreen-portal');
    await expect(fullscreen.getByRole('textbox')).toHaveText('Tas kanvas');
    await page.goBack();
    await expect(fullscreen).toBeHidden();
    await expect(editor).toHaveText('Tas kanvas');
    await expect(page).toHaveURL(/\/admin\/items\/create\/physical/);
  });

  test('Desktop: buat item promo/unggulan + focal point interaktif & hidrasi ?action=edit&id=', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('desktop'), 'khusus proyek desktop');
    test.skip(!EMAIL || !PASSWORD, 'kredensial uji tidak diset (CATAVOR_ADMIN_EMAIL/PASSWORD)');

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const { slug, origin } = await authenticateMerchant(page);
    const uniqueName = `E2E Regresi Desktop ${Date.now()}`;
    let createdId: number | null = null;

    try {
      await page.goto(`/${slug}/admin/items?action=create&type=physical`, { waitUntil: 'domcontentloaded' });
      const nameInput = page.locator('[data-field-key="name"] input').first();
      await nameInput.waitFor({ state: 'visible', timeout: 20_000 });
      await nameInput.fill(uniqueName);
      await page.locator('[data-field-key="price"] input').first().fill('180000');

      const compareInput = page.locator('input[aria-label="Harga Coret Promo"]').first();
      await compareInput.fill('300000');
      await expect(page.getByText('Hemat 40%').first()).toBeVisible();

      const featuredSwitch = page.locator('button[role="switch"]', { hasText: 'Jadikan Item Unggulan' }).first();
      await featuredSwitch.click();
      await expect(featuredSwitch).toHaveAttribute('aria-checked', 'true');

      await page.locator('input[type="file"]:not([multiple])').first().setInputFiles({
        name: 'desktop-focal.png',
        mimeType: 'image/png',
        buffer: createSamplePngBuffer(),
      });

      const focusToggleBtn = page.locator('button[aria-label="Atur titik fokus foto 1"]').first();
      await focusToggleBtn.waitFor({ state: 'visible', timeout: 8_000 });
      await focusToggleBtn.click();

      const focalStage = page.locator('[role="slider"][aria-label="Pilih titik fokus foto produk"]').first();
      const box = await focalStage.boundingBox();
      expect(box, 'slider fokus harus memiliki boundingBox').not.toBeNull();
      await page.mouse.click(box!.x + box!.width * 0.25, box!.y + box!.height * 0.75);
      await expect(page.getByText('Titik Fokus (25% 75%)').first()).toBeVisible();
      await page.getByRole('button', { name: 'Selesai' }).first().click();

      const descEditor = page.locator('[data-field-key="description"] textarea, [data-field-key="description"] [contenteditable="true"]').first();
      if ((await descEditor.evaluate((el) => el.tagName)) === 'TEXTAREA') {
        await descEditor.fill('Deskripsi regresi desktop promo & focal point.');
      } else {
        await descEditor.click();
        await page.keyboard.type('Deskripsi regresi desktop promo & focal point.');
      }
      await page.locator('[data-field-key="attr_weight"] input').first().fill('350');

      await fillMissingStoreWhatsApp(page, slug);

      const postPromise = page.waitForResponse(
        (res) => res.url().includes('/api/products') && res.request().method() === 'POST',
        { timeout: 20_000 }
      );
      await page.getByRole('button', { name: /Simpan Item/i }).first().click();
      const postRes = await postPromise;
      expect(postRes.ok(), `POST /api/products gagal (${postRes.status()})`).toBe(true);
      const postJson = await postRes.json();
      createdId = Number(postJson?.data?.id || 0);
      expect(createdId).toBeGreaterThan(0);

      // Verifikasi deep-link ?action=edit&id=... benar-benar terhidrasi penuh
      await page.goto(`/${slug}/admin/items?action=edit&id=${createdId}&type=physical`, { waitUntil: 'domcontentloaded' });
      const hydratedCompare = page.locator('input[aria-label="Harga Coret Promo"]').first();
      await hydratedCompare.waitFor({ state: 'visible', timeout: 15_000 });
      await expect(hydratedCompare).toHaveValue(/300/, { timeout: 15_000 });
      await expect(page.getByText('Fokus (25% 75%)').first()).toBeVisible();

      // Verifikasi kartu publik & detail memakai focal point + UNGGULAN + -40%
      await page.goto(`/${slug}`, { waitUntil: 'domcontentloaded' });
      const card = page.locator('.catavor-product-card').filter({ hasText: uniqueName }).first();
      await card.waitFor({ state: 'visible', timeout: 15_000 });
      const cardFocus = await card.locator('img').first().evaluate((img) => getComputedStyle(img).objectPosition);
      expect(cardFocus).toBe('25% 75%');
      await expect(card).toContainText(/UNGGULAN/i);
      await expect(card).toContainText(/-40%/);
      await expect(card.locator('del').first()).toContainText(/300/);

      expect(pageErrors).toEqual([]);
    } finally {
      if (createdId) {
        await page.request.delete(`/api/products/${createdId}`, {
          headers: { Origin: origin, 'X-Store-Slug': slug },
        });
      }
    }
  });

  test('Tablet: hidrasi ?action=edit&id= + ubah focal point preset Kanan & verifikasi etalase', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('tablet'), 'khusus proyek tablet');
    test.skip(!EMAIL || !PASSWORD, 'kredensial uji tidak diset (CATAVOR_ADMIN_EMAIL/PASSWORD)');

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const { slug, origin } = await authenticateMerchant(page);
    const uniqueName = `E2E Regresi Tablet ${Date.now()}`;
    const createdId = await createSeedProductViaApi(page, {
      slug,
      origin,
      name: uniqueName,
      initialFocus: '25% 75%',
    });

    try {
      await page.goto(`/${slug}/admin/items?action=edit&id=${createdId}&type=physical`, { waitUntil: 'domcontentloaded' });
      const tabletCompare = page.locator('input[aria-label="Harga Coret Promo"]').first();
      await tabletCompare.waitFor({ state: 'visible', timeout: 20_000 });
      await expect(tabletCompare).toHaveValue(/300/, { timeout: 15_000 });

      const focusBtn = page.locator('button[aria-label="Atur titik fokus foto 1"]').first();
      await expect(focusBtn).toContainText('25% 75%');
      await focusBtn.click();

      await page.getByRole('button', { name: 'Kanan', exact: true }).first().click();
      await expect(page.getByText('Titik Fokus (80% 50%)').first()).toBeVisible();
      await page.getByRole('button', { name: 'Selesai' }).first().click();

      await fillMissingStoreWhatsApp(page, slug);

      const putPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/products/${createdId}`) && res.request().method() === 'PUT',
        { timeout: 20_000 }
      );
      await page.locator('[data-testid="btn-simpan-produk"]').first().click();
      const putRes = await putPromise;
      expect(putRes.ok(), `PUT tablet gagal (${putRes.status()})`).toBe(true);

      await page.goto(`/${slug}`, { waitUntil: 'domcontentloaded' });
      const card = page.locator('.catavor-product-card').filter({ hasText: uniqueName }).first();
      await card.waitFor({ state: 'visible', timeout: 15_000 });
      const cardFocus = await card.locator('img').first().evaluate((img) => getComputedStyle(img).objectPosition);
      expect(cardFocus).toBe('80% 50%');

      expect(pageErrors).toEqual([]);
    } finally {
      await page.request.delete(`/api/products/${createdId}`, {
        headers: { Origin: origin, 'X-Store-Slug': slug },
      });
    }
  });

  test('Mobile: Detail -> Edit Data merchant, hidrasi crudImageFocus, inline focal editor >=44px', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('mobile'), 'khusus proyek mobile');
    test.skip(!EMAIL || !PASSWORD, 'kredensial uji tidak diset (CATAVOR_ADMIN_EMAIL/PASSWORD)');

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const { slug, origin } = await authenticateMerchant(page);
    const uniqueName = `E2E Regresi Mobile ${Date.now()}`;
    const createdId = await createSeedProductViaApi(page, {
      slug,
      origin,
      name: uniqueName,
      initialFocus: '80% 50%',
    });

    try {
      await page.goto(`/${slug}/admin/items`, { waitUntil: 'domcontentloaded' });
      const mobileCard = page.locator('.inventory-item').filter({
        has: page.getByRole('heading', { name: uniqueName, exact: true }),
      });
      await mobileCard.waitFor({ state: 'visible', timeout: 20_000 });
      await expect(mobileCard).toContainText(/UNGGULAN/i);
      await expect(mobileCard).toContainText(/-40%/);

      await mobileCard.getByRole('button', { name: /Detail/i }).first().click();
      const editDataBtn = page.getByRole('button', { name: /Edit Data/i }).first();
      await editDataBtn.waitFor({ state: 'visible', timeout: 15_000 });
      await editDataBtn.click();

      const mobileCompare = page.locator('input[aria-label="Harga Coret Promo"]').first();
      await mobileCompare.waitFor({ state: 'visible', timeout: 15_000 });
      await expect(mobileCompare).toHaveValue(/300/, { timeout: 15_000 });

      const mobileFocusBtn = page.locator('button[aria-label="Atur titik fokus foto 1"]').first();
      await mobileFocusBtn.waitFor({ state: 'visible', timeout: 8_000 });
      const focusBox = await mobileFocusBtn.boundingBox();
      expect(focusBox && focusBox.height, 'tombol fokus mobile wajib >= 44px').toBeGreaterThanOrEqual(44);
      await expect(mobileFocusBtn).toContainText('80% 50%');

      await mobileFocusBtn.click();
      expect(await page.locator('[role="dialog"]').count(), 'tidak boleh menumpuk dialog di Mobile').toBe(0);

      await page.getByRole('button', { name: 'Atas', exact: true }).first().click();
      await expect(page.getByText('Titik Fokus (50% 15%)').first()).toBeVisible();
      await page.getByRole('button', { name: 'Selesai' }).first().click();

      await fillMissingStoreWhatsApp(page, slug);

      const putPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/products/${createdId}`) && res.request().method() === 'PUT',
        { timeout: 20_000 }
      );
      await page.getByRole('button', { name: /Simpan Item/i }).first().click();
      const putRes = await putPromise;
      expect(putRes.ok(), `PUT mobile gagal (${putRes.status()})`).toBe(true);

      // Cards crop to the saved focus. The detail gallery keeps the entire poster in view.
      await page.goto(`/${slug}`, { waitUntil: 'domcontentloaded' });
      const cardImage = page.locator('.catavor-product-card').getByRole('img', { name: uniqueName, exact: true });
      await expect(cardImage).toHaveCSS('object-position', '50% 15%', { timeout: 15_000 });

      await page.goto(`/${slug}?item=${createdId}`, { waitUntil: 'domcontentloaded' });
      const detailHeroImg = page.locator('.catavor-detail-page').getByRole('img', { name: uniqueName, exact: true });
      await expect(detailHeroImg).toBeVisible({ timeout: 15_000 });
      await expect(detailHeroImg).toHaveCSS('object-fit', 'contain');
      await expect(detailHeroImg).toHaveCSS('object-position', '50% 50%');

      const detailHeroInfo = page.locator('.catavor-detail-hero-info').first();
      await expect(detailHeroInfo).toContainText(/UNGGULAN/i);
      await expect(detailHeroInfo).toContainText(/-40%/);

      expect(pageErrors).toEqual([]);
    } finally {
      await page.request.delete(`/api/products/${createdId}`, {
        headers: { Origin: origin, 'X-Store-Slug': slug },
      });
    }
  });
});
