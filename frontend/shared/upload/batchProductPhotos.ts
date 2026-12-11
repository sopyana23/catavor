import { stageDeferredImageFile, type StagedImageSelection } from './deferredImageUpload.ts';

export const MAX_PRODUCT_PHOTO_SLOTS = 10;
export const MAX_PRODUCT_PHOTO_SIZE_BYTES = 10 * 1024 * 1024;

const ALLOWED_PRODUCT_IMAGE_MIMES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/svg+xml',
  'image/bmp',
  'image/heic',
  'image/heif',
];

const ALLOWED_PRODUCT_IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|svg|bmp|heic|heif)$/i;

export interface RejectedPhotoInfo {
  name: string;
  reason: string;
}

export interface BatchPhotoStageResult {
  accepted: StagedImageSelection[];
  rejected: RejectedPhotoInfo[];
  skippedOverQuota: number;
  quotaFullBeforeStart: boolean;
  feedbackMessage: string;
  feedbackTone: 'success' | 'info' | 'error';
}

export function snapshotSelectedFiles(files: FileList | ReadonlyArray<File> | null | undefined): File[] {
  if (!files) return [];
  return Array.from(files).filter((f): f is File => Boolean(f));
}

export async function processBatchProductPhotoSelections(params: {
  files: FileList | ReadonlyArray<File>;
  existingValidCount: number;
  maxPhotos?: number;
  stageFileFn?: typeof stageDeferredImageFile;
}): Promise<BatchPhotoStageResult> {
  const maxPhotos = params.maxPhotos ?? MAX_PRODUCT_PHOTO_SLOTS;
  const stageFn = params.stageFileFn ?? stageDeferredImageFile;
  const selected = snapshotSelectedFiles(params.files);

  if (selected.length === 0) {
    return {
      accepted: [],
      rejected: [],
      skippedOverQuota: 0,
      quotaFullBeforeStart: false,
      feedbackMessage: 'Tidak ada file foto yang terbaca dari pemilih berkas.',
      feedbackTone: 'error',
    };
  }

  const remainingSlots = Math.max(0, maxPhotos - Math.max(0, params.existingValidCount));
  if (remainingSlots <= 0) {
    return {
      accepted: [],
      rejected: [],
      skippedOverQuota: selected.length,
      quotaFullBeforeStart: true,
      feedbackMessage: `Maksimal ${maxPhotos} foto produk telah tercapai. Hapus salah satu foto sebelum menambah lagi.`,
      feedbackTone: 'error',
    };
  }

  const accepted: StagedImageSelection[] = [];
  const rejected: RejectedPhotoInfo[] = [];
  let skippedOverQuota = 0;

  for (const file of selected) {
    if (accepted.length >= remainingSlots) {
      skippedOverQuota++;
      continue;
    }
    const staged = await stageFn(file, {
      maxSizeBytes: MAX_PRODUCT_PHOTO_SIZE_BYTES,
      maxSizeLabel: 'Ukuran foto melebihi batas maksimal 10MB.',
      allowedMimeTypes: ALLOWED_PRODUCT_IMAGE_MIMES,
      allowedExtRegex: ALLOWED_PRODUCT_IMAGE_EXT,
      invalidTypeMessage: 'Format berkas tidak didukung (gunakan JPG, PNG, WebP, atau GIF).',
    });
    if (staged.ok) {
      accepted.push(staged.selection);
    } else {
      rejected.push({ name: file.name || 'file', reason: staged.error });
    }
  }

  const parts: string[] = [];
  if (accepted.length > 0) {
    parts.push(`${accepted.length} foto berhasil dipilih dan siap diunggah saat Simpan Item.`);
  }
  if (rejected.length > 0) {
    const firstReason = rejected[0].reason;
    parts.push(
      rejected.length === 1
        ? `1 berkas ditolak (${rejected[0].name}): ${firstReason}`
        : `${rejected.length} berkas ditolak (mis. ${rejected[0].name}): ${firstReason}`,
    );
  }
  if (skippedOverQuota > 0) {
    parts.push(`${skippedOverQuota} foto dilewati karena batas maksimal ${maxPhotos} foto.`);
  }

  const feedbackTone: 'success' | 'info' | 'error' =
    accepted.length === 0 ? 'error' : rejected.length > 0 || skippedOverQuota > 0 ? 'info' : 'success';

  return {
    accepted,
    rejected,
    skippedOverQuota,
    quotaFullBeforeStart: false,
    feedbackMessage: parts.join(' '),
    feedbackTone,
  };
}
