import { EventoEditor } from "@/components/admin/EventoEditor";
export default async function EditEventoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">Modifica evento</h2>
      <EventoEditor slug={slug} />
    </div>
  );
}
