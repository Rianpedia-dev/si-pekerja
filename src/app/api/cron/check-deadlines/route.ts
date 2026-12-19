import { NextRequest, NextResponse } from "next/server";
import { syncDeadlineNotifications } from "@/lib/db-queries";

async function handleCron(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const created = await syncDeadlineNotifications();
  return NextResponse.json({
    ok: true,
    createdNotifications: created,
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
