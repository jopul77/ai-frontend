import { EventoEditor } from "@/components/admin/EventoEditor";
import { isTemaStorico } from "@/lib/pagine-fisse";
export default async function EditEventoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const storico = await isTemaStorico();
  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">{storico ? "Modifica evento" : "Modifica attività"}</h2>
      <EventoEditor slug={slug} />
    </div>
  );
}
