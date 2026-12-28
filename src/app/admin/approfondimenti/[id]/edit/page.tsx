import { ApprofondimentoEditor } from "@/components/admin/ApprofondimentoEditor";
import { api } from "@/lib/api";
import { TitoloSito } from "@/components/admin/TitoloSito";

/**
 * Accetta sia ID numerico sia slug nell'URL.
 * Serve perché il bot WhatsApp invia notifiche con link del tipo
 *   /admin/approfondimenti/{slug}/edit
 * (vedi WhatsAppOutboundService.buildMessage nel backend).
 */
export default async function EditApprofondimentoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // 1) ID numerico → editor diretto
  const numericId = Number.parseInt(id, 10);
  if (!Number.isNaN(numericId) && String(numericId) === id.trim()) {
    return (
      <div>
        <TitoloSito storico="Modifica approfondimento" altrove="Modifica news" />
        <ApprofondimentoEditor approfondimentoId={numericId} />
      </div>
    );
  }

  // 2) Altrimenti trattalo come slug: risolvi l'ID e renderizza.
  try {
    const approf = await api.approfondimenti.bySlug(id);
    if (approf?.id) {
      return (
        <div>
          <TitoloSito storico="Modifica approfondimento" altrove="Modifica news" />
          <ApprofondimentoEditor approfondimentoId={approf.id} />
        </div>
      );
    }
  } catch {
    // fall-through a messaggio d'errore
  }

  return (
    <div className="max-w-xl mx-auto mt-10 rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
      <p className="font-semibold">Approfondimento non trovato</p>
      <p className="mt-1">Nessun approfondimento corrisponde a <code className="font-mono">{id}</code>.</p>
    </div>
  );
}

