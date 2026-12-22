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

export interface SupabaseStorageItem {
  name: string;
  id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export async function listSupabaseStorageObjects(
  prefix: string
): Promise<Array<{ path: string; createdAtMs: number | null }>> {
  const cfg = getSupabaseStorageConfig();
  if (!cfg) return [];

  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, "");
  const results: Array<{ path: string; createdAtMs: number | null }> = [];
  const limit = 1000;
  let offset = 0;

  while (true) {
    const endpoint = `${cfg.url}/storage/v1/object/list/${encodeURIComponent(cfg.bucket)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        apikey: cfg.serviceRoleKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prefix: cleanPrefix,
        limit,
        offset,
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `Gagal membaca daftar file Supabase Storage (${res.status})${detail ? `: ${detail}` : ""}`
      );
    }

    const items = (await res.json()) as SupabaseStorageItem[];
    if (!Array.isArray(items) || items.length === 0) break;

    for (const item of items) {
      if (!item.name || item.id === null) continue;
      const timestamp = item.created_at ?? item.updated_at;
      const parsedMs = timestamp ? Date.parse(timestamp) : Number.NaN;
      results.push({
        path: cleanPrefix ? `${cleanPrefix}/${item.name}` : item.name,
        createdAtMs: Number.isFinite(parsedMs) ? parsedMs : null,
      });
    }

    if (items.length < limit) break;
    offset += limit;
  }

  return results;
}

export async function deleteFromSupabaseStorage(
  objectPaths: string[]
): Promise<number> {
  const cfg = getSupabaseStorageConfig();
  if (!cfg || objectPaths.length === 0) return 0;

  let deleted = 0;
  const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}`;

  for (let i = 0; i < objectPaths.length; i += 100) {
    const batch = objectPaths.slice(i, i + 100);
    const res = await fetch(endpoint, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        apikey: cfg.serviceRoleKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: batch }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `Gagal menghapus file di Supabase Storage (${res.status})${detail ? `: ${detail}` : ""}`
      );
    }
    deleted += batch.length;
  }

  return deleted;
}
