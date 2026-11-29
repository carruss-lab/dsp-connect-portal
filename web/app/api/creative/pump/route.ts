import { after, NextResponse } from "next/server";
import { runStudio } from "@/lib/adStudio";
import { runVideo } from "@/lib/videoJob";
import { claim, kick } from "@/lib/studioQueue";

// Starts the next ad studio job in line when a slot is free, in this function call of its own (so every job gets
// the full time and memory limit). Called by the site itself only: when a job is added, when one finishes, and
// while an owner's page is waiting.

export const maxDuration = 800;

export async function POST(req: Request) {
  if (!process.env.SERVER_SECRET || req.headers.get("x-server-secret") !== process.env.SERVER_SECRET) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const job = await claim().catch((e) => { console.error("studio claim failed", e); return null; });
  if (!job) return NextResponse.json({ started: null });
  // Another slot may be free too: let another call take the next job.
  await kick();
  after(() => (job.kind === "video" ? runVideo(job.strategy_id, job.notify) : runStudio(job.strategy_id, job.notify)));
  return NextResponse.json({ started: job });
}
