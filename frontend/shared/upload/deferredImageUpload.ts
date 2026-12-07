export interface StagedImageSelection {
  file: File;
  previewUrl: string;
}

export interface StageImageOptions {
  maxSizeBytes?: number;
  maxSizeLabel?: string;
  allowedMimeTypes?: string[];
  allowedExtRegex?: RegExp;
  invalidTypeMessage?: string;
  requireSquare?: boolean;
  nonSquareMessage?: string;
  prevPreviewUrl?: string | null;
}

export interface UploadDeferredOptions {
  endpoint: string;
  file: File;
  headers?: Record<string, string>;
  extraFields?: Record<string, string>;
  fetchImpl?: typeof fetch;
}

export function isPendingBlobUrl(value?: string | null): boolean {
  return typeof value === 'string' && value.startsWith('blob:');
}

export function isInlineDataImageUrl(value?: string | null): boolean {
  return typeof value === 'string' && /^data:image\//i.test(value.trim());
}

export function visibleImageUrlValue(value?: string | null): string {
  if (!value || isPendingBlobUrl(value) || isInlineDataImageUrl(value)) return '';
  return value;
}

export function sanitizePersistedImageUrl(value?: string | null): string {
  if (!value || isPendingBlobUrl(value) || isInlineDataImageUrl(value)) return '';
  return value.trim();
}

export function revokePendingBlobUrl(url?: string | null): void {
  if (isPendingBlobUrl(url) && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(url as string);
    } catch {}
  }
}

export function revokeAttachmentBlobUrls(
  items?: ReadonlyArray<{ blob_url?: string | null; file_url?: string | null } | null> | null,
): void {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    if (!item) continue;
    revokePendingBlobUrl(item.blob_url);
    if (item.file_url && item.file_url !== item.blob_url) {
      revokePendingBlobUrl(item.file_url);
    }
  }
}

export function revokeRemovedAttachmentBlobUrls(
  prev?: ReadonlyArray<{ blob_url?: string | null; file_url?: string | null } | null> | null,
  next?: ReadonlyArray<{ blob_url?: string | null; file_url?: string | null } | null> | null,
): void {
  if (!Array.isArray(prev) || prev.length === 0) return;
  const activeUrls = new Set<string>();
  if (Array.isArray(next)) {
    for (const item of next) {
      if (!item) continue;
      if (isPendingBlobUrl(item.blob_url)) activeUrls.add(item.blob_url as string);
      if (isPendingBlobUrl(item.file_url)) activeUrls.add(item.file_url as string);
    }
  }
  const seenRevoked = new Set<string>();
  for (const item of prev) {
    if (!item) continue;
    for (const candidate of [item.blob_url, item.file_url]) {
      if (isPendingBlobUrl(candidate) && !activeUrls.has(candidate as string) && !seenRevoked.has(candidate as string)) {
        seenRevoked.add(candidate as string);
        revokePendingBlobUrl(candidate);
      }
    }
  }
}

export function validateSquareImageDimensions(file: File): Promise<boolean> {
  if (typeof window === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return Promise.resolve(true);
  }
  return new Promise<boolean>((resolve) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(Math.abs(img.width - img.height) <= 2);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(false);
    };
    img.src = objectUrl;
  });
}

export async function stageDeferredImageFile(
  file: File | null | undefined,
  options: StageImageOptions = {},
): Promise<{ ok: true; selection: StagedImageSelection } | { ok: false; error: string }> {
  if (!file) {
    return { ok: false, error: 'Berkas tidak ditemukan.' };
  }

  const maxSizeBytes = options.maxSizeBytes ?? 5 * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    const maxMB = Math.round(maxSizeBytes / (1024 * 1024));
    return { ok: false, error: options.maxSizeLabel || `Ukuran berkas maksimal ${maxMB}MB.` };
  }

  const mime = String(file.type || '').toLowerCase();
  if (options.allowedMimeTypes && options.allowedMimeTypes.length > 0) {
    const extMatch = options.allowedExtRegex ? options.allowedExtRegex.test(file.name || '') : false;
    if (!options.allowedMimeTypes.includes(mime) && !extMatch) {
      return {
        ok: false,
        error: options.invalidTypeMessage || 'Format berkas harus berupa gambar (PNG, JPG, WebP, SVG).',
      };
    }
  } else if (mime && !mime.startsWith('image/')) {
    return {
      ok: false,
      error: options.invalidTypeMessage || 'Format berkas harus berupa gambar yang valid.',
    };
  }

  if (options.requireSquare) {
    const isSquare = await validateSquareImageDimensions(file);
    if (!isSquare) {
      return {
        ok: false,
        error:
          options.nonSquareMessage ||
          'Logo/Ikon harus berukuran persegi (rasio 1:1, contoh: 512x512px atau 200x200px).',
      };
    }
  }

  revokePendingBlobUrl(options.prevPreviewUrl);
  const previewUrl = URL.createObjectURL(file);
  return { ok: true, selection: { file, previewUrl } };
}

export async function uploadDeferredImageFile(
  opts: UploadDeferredOptions,
): Promise<{ url: string; key: string }> {
  const formData = new FormData();
  formData.append('image', opts.file);
  formData.append('file', opts.file);
  if (opts.extraFields) {
    Object.entries(opts.extraFields).forEach(([k, v]) => {
      formData.append(k, v);
    });
  }

  const doFetch = opts.fetchImpl || fetch;
  const res = await doFetch(opts.endpoint, {
    method: 'POST',
    credentials: 'include',
    headers: opts.headers,
    body: formData,
  });

  const json = await res.json().catch(() => null);
  const url = json?.url || json?.data?.url || json?.path || json?.file_url || '';
  const key = String(json?.key || json?.storage_key || json?.data?.key || '');
  if (!res.ok || (json?.success === false) || !url) {
    throw new Error(json?.message || json?.error || 'Gagal mengunggah gambar ke server.');
  }
  return { url: String(url).trim(), key };
}

export async function rollbackUploadedStorageObject(params: {
  key: string;
  headers?: Record<string, string>;
  apiBase?: string;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const cleanKey = String(params.key || '').trim();
  if (!cleanKey) return;
  const base = (params.apiBase || '/api').replace(/\/+$/, '');
  const doFetch = params.fetchImpl || fetch;
  try {
    await doFetch(`${base}/storage/file?key=${encodeURIComponent(cleanKey)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: params.headers,
    });
  } catch {}
}

export async function resolveOrUploadDeferredImage(params: {
  currentValue?: string | null;
  staged: StagedImageSelection | null;
  uploadOpts: Omit<UploadDeferredOptions, 'file'>;
}): Promise<{ finalUrl: string; uploadedKey: string }> {
  const trimmed = String(params.currentValue || '').trim();
  const { staged, uploadOpts } = params;

  if (staged && (trimmed === staged.previewUrl || isPendingBlobUrl(trimmed))) {
    const uploaded = await uploadDeferredImageFile({
      ...uploadOpts,
      file: staged.file,
    });
    revokePendingBlobUrl(staged.previewUrl);
    return { finalUrl: uploaded.url, uploadedKey: uploaded.key };
  }

  revokePendingBlobUrl(staged?.previewUrl);
  return {
    finalUrl: isPendingBlobUrl(trimmed) ? '' : trimmed,
    uploadedKey: '',
  };
}
