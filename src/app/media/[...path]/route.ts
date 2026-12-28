import type { NextRequest } from "next/server";
import { inoltra } from "@/lib/inoltro-backend";

/** /media/<percorso> → backend del sito, /api/media/<percorso>. */
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };

async function gestisci(req: NextRequest, { params }: Ctx) {
  return inoltra(req, (await params).path, "/media");
}

export { gestisci as GET, gestisci as HEAD };
