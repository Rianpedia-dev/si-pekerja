import { NextRequest, NextResponse } from "next/server";
import { syncDeadlineNotifications } from "@/lib/db-queries";
import { cleanupOrphanStorageFiles } from "@/lib/storage-cleanup";

async function handleCron(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const created = await syncDeadlineNotifications();
  let cleanedStorageFiles = 0;
  try {
    const cleanup = await cleanupOrphanStorageFiles();
    cleanedStorageFiles = cleanup.deleted;
  } catch (err) {
    console.error("[Cron][StorageCleanup]", err);
  }

  return NextResponse.json({
    ok: true,
    createdNotifications: created,
    cleanedStorageFiles,
    checkedAt: new Date().toISOString(),
  });
}

// Vercel Cron memanggil via GET; pemanggil eksternal tetap bisa memakai POST
export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
