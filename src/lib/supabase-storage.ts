import "server-only";

function getSupabaseStorageConfig() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "sipekerja-uploads";

  if (!url || !serviceRoleKey) return null;
  return { url, serviceRoleKey, bucket };
}

export function isSupabaseStorageConfigured(): boolean {
  return getSupabaseStorageConfig() !== null;
}

function encodeObjectPath(objectPath: string): string {
  return objectPath
    .split("/")
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

export async function uploadToSupabaseStorage(
  objectPath: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const cfg = getSupabaseStorageConfig();
  if (!cfg) {
    throw new Error("Supabase Storage belum dikonfigurasi.");
  }

  const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${encodeObjectPath(objectPath)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.serviceRoleKey}`,
      apikey: cfg.serviceRoleKey,
      "Content-Type": contentType,
      "x-upsert": "true",
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Gagal mengunggah ke Supabase Storage (${res.status})${detail ? `: ${detail}` : ""}`
    );
  }
}

export async function downloadFromSupabaseStorage(
  objectPath: string
): Promise<{ data: ArrayBuffer; contentType: string | null } | null> {
  const cfg = getSupabaseStorageConfig();
  if (!cfg) return null;

  const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${encodeObjectPath(objectPath)}`;
  const res = await fetch(endpoint, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${cfg.serviceRoleKey}`,
      apikey: cfg.serviceRoleKey,
    },
  });

  if (res.status === 404 || res.status === 400) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Gagal membaca file dari Supabase Storage (${res.status}).`);
  }

  return {
    data: await res.arrayBuffer(),
    contentType: res.headers.get("content-type"),
  };
}
