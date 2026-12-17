export function formatFileSize(bytes, { mbDigits = 1, allowBytes = true } = {}) {
  if (!Number.isFinite(bytes)) return 'Size unavailable';
  if (allowBytes && bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(mbDigits)} MB`;
}
