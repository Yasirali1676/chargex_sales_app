import api, { extractDbData } from '../lib/apiClient';

/**
 * Two-step presigned upload flow for profile pictures.
 *
 * Usage:
 *   const { file_url } = await uploadProfilePicture(file);
 *
 * Step 1 — ask backend for a presigned R2 URL.
 * Step 2 — PUT the binary file directly to R2.
 * Step 3 — confirm the upload with the backend to get the public URL.
 */
export async function uploadProfilePicture(file, on_progress) {
  // ── Step 1: get presigned URL ──────────────────────────────────────────────
  const presign_resp = await api.post('/admin/sp/upload/picture/presign', {
    filename:  file.name,
    filesize:  file.size,
    mime_type: file.type,
  });
  const { uploadUrl, metadata } = extractDbData(presign_resp);

  // ── Step 2: PUT binary directly to R2 (bypasses our server) ───────────────
  await fetch(uploadUrl, {
    method:  'PUT',
    body:    file,
    headers: { 'Content-Type': file.type },
  });
  if (on_progress) on_progress(75);

  // ── Step 3: confirm with backend to register and get public URL ───────────
  const confirm_resp = await api.post('/admin/sp/upload/picture/confirm', {
    metadata,
    mime_type:     file.type,
    filesize_kb:   Math.ceil(file.size / 1024),
    original_name: file.name,
  });
  if (on_progress) on_progress(100);

  return extractDbData(confirm_resp); // { record_id, file_name, file_url }
}

/**
 * Upload a document (e.g. Installer CNIC PDF) via Elephant S2S store.
 * Multipart to Partner Portal → elephant.s2s.store (no browser→Cloudflare CORS).
 *
 * @returns {{ file_url, file_name, elephant_record_id, record_id }}
 */
export async function uploadDocumentFile(file) {
  const form = new FormData();
  form.append('file', file);
  const response = await api.post('/admin/sp/upload/document', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return extractDbData(response);
}
