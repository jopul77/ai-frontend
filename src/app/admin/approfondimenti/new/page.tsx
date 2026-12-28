import { ApprofondimentoEditor } from "@/components/admin/ApprofondimentoEditor";
import { TitoloSito } from "@/components/admin/TitoloSito";

export default function NuovoApprofondimentoPage() {
  return (
    <div>
      <TitoloSito storico="Nuovo approfondimento" altrove="Nuova news" />
      <ApprofondimentoEditor />
    </div>
  );
}

