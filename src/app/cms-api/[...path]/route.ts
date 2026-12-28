import type { NextRequest } from "next/server";
import { inoltra } from "@/lib/inoltro-backend";

/**
 * /cms-api/<percorso> → backend del sito, /api/<percorso>.
 * Usato dai componenti che girano nel browser, per restare sullo stesso dominio.
 */
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };

async function gestisci(req: NextRequest, { params }: Ctx) {
  return inoltra(req, (await params).path);
}

export { gestisci as GET, gestisci as HEAD, gestisci as POST, gestisci as PUT, gestisci as PATCH, gestisci as DELETE };
