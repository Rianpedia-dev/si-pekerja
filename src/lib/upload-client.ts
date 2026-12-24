export interface UploadApiResponse {
  fileUrl?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  error?: string;
}

export function isDemoFileUrl(url?: string | null): boolean {
  return !url || url.startsWith("#");
}

export function withDownloadParam(
  url: string,
  fileName?: string | null
): string {
  if (
    !url ||
    isDemoFileUrl(url) ||
    url.startsWith("data:") ||
    url.startsWith("blob:")
  ) {
    return url;
  }
  if (!url.startsWith("/api/files/") && !url.startsWith("/api/public/files/")) {
    return url;
  }
  const sep = url.includes("?") ? "&" : "?";
  const nameParam = fileName?.trim()
    ? `&name=${encodeURIComponent(fileName.trim())}`
    : "";
  return `${url}${sep}download=1${nameParam}`;
}

export async function parseUploadApiResponse(
  res: Response
): Promise<UploadApiResponse> {
  if (res.status === 413) {
    return {
      error:
        "Ukuran file melebihi batas unggah server (pada hosting seperti Vercel maks. ~4 MB per request).",
    };
  }
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return {
      error: res.ok
        ? "Respons server tidak valid."
        : "Gagal mengunggah file. Server mengembalikan respons tidak valid atau ukuran file melebihi batas server.",
    };
  }
  try {
    return (await res.json()) as UploadApiResponse;
  } catch {
    return {
      error: "Gagal membaca respons unggahan dari server.",
    };
  }
}
