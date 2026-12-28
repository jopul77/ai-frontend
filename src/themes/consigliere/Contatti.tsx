/**
 * Blocco contatti: testo a sinistra, modulo a destra. Lo stesso blocco compare
 * in fondo alla home e nella scheda del pannello.
 *
 * L'invio non è ancora collegato al backend: il modulo lo dichiara e il
 * pulsante non spedisce nulla.
 */
export function BloccoContatti({
  idPrefisso,
  foto,
  titoloPrincipale = false,
}: Readonly<{ idPrefisso: string; foto?: string; titoloPrincipale?: boolean }>) {
  const titolo = "Hai una segnalazione? Scrivimi, ti rispondo.";
  return (
    <div className="wrap two">
      <div>
        <p className="eyebrow">Contatti</p>
        {titoloPrincipale ? <h1 className="come-h2">{titolo}</h1> : <h2>{titolo}</h2>}
        <p className="sub">
          Un&apos;idea, un problema nel tuo quartiere, una domanda sul Consiglio: leggo tutto e rispondo.
        </p>
        {foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="foto bassa" src={foto} alt="" loading="lazy" />
        )}
      </div>
      <form aria-describedby={`${idPrefisso}-nota`}>
        <label>
          Nome
          <input name="n" autoComplete="name" required />
        </label>
        <label>
          Email
          <input name="e" type="email" autoComplete="email" required />
        </label>
        <label>
          Messaggio
          <textarea name="m" rows={3} required />
        </label>
        <button className="btn light" type="button" disabled>Invia il messaggio</button>
        <p className="note" id={`${idPrefisso}-nota`} role="status">
          Il modulo non è ancora attivo: il messaggio non viene inviato.
        </p>
      </form>
    </div>
  );
}
