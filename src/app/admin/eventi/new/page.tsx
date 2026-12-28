import { EventoEditor } from "@/components/admin/EventoEditor";
import { isTemaStorico } from "@/lib/pagine-fisse";

export default async function NuovoEventoPage() {
  const storico = await isTemaStorico();
  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">{storico ? "Nuovo evento" : "Nuova attività"}</h2>
      <EventoEditor />
    </div>
  );
}

