/**
 * Trigger a browser download from a CSV blob (same pattern as Invoices export).
 */
export function downloadCsvBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Axios `responseType: 'blob'` errors arrive as a JSON Blob, not a parsed body. */
export async function csvExportErrorMessage(error, fallback = 'Failed to export CSV.') {
  const data = error?.response?.data;
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      return parsed.ERROR_DESCRIPTION || fallback;
    } catch {
      return fallback;
    }
  }
  return data?.ERROR_DESCRIPTION || error?.message || fallback;
}

/** Reject a 200 JSON error body that arrived as a blob. */
export async function assertCsvBlob(blob, fallback = 'Failed to export CSV.') {
  if (blob && blob.type && String(blob.type).includes('application/json')) {
    let description = fallback;
    try {
      const parsed = JSON.parse(await blob.text());
      description = parsed.ERROR_DESCRIPTION || fallback;
    } catch {
      /* keep fallback */
    }
    throw new Error(description);
  }
  return blob;
}
