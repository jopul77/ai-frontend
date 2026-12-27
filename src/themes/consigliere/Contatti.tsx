/**
 * Blocco contatti del tema: testo a sinistra, modulo a destra, su fondo blu.
 * Lo stesso blocco compare in fondo alla home e nella scheda del pannello.
 *
 * L'invio non è ancora collegato al backend: il modulo lo dichiara e il
 * pulsante non spedisce nulla.
 */
export function BloccoContatti({ idPrefisso }: Readonly<{ idPrefisso: string }>) {
  return (
    <div className="tc-dentro tc-due">
      <div>
        <p className="tc-occhiello">Contatti</p>
        <h2 className="tc-titolo">Hai una segnalazione? Scrivimi, ti rispondo.</h2>
        <p className="tc-sotto">
          Un&apos;idea, un problema nel tuo quartiere, una domanda sul Consiglio: leggo tutto e rispondo.
        </p>
      </div>
      <form className="tc-modulo" aria-describedby={`${idPrefisso}-nota`}>
        <label htmlFor={`${idPrefisso}-nome`}>
          Nome
          <input id={`${idPrefisso}-nome`} name="nome" autoComplete="name" required />
        </label>
        <label htmlFor={`${idPrefisso}-email`}>
          Email
          <input id={`${idPrefisso}-email`} name="email" type="email" autoComplete="email" required />
        </label>
        <label htmlFor={`${idPrefisso}-messaggio`}>
          Messaggio
          <textarea id={`${idPrefisso}-messaggio`} name="messaggio" rows={3} required />
        </label>
        <button className="tc-pillola tc-piena-bianca" type="button" disabled>
          Invia il messaggio
        </button>
        <p className="tc-nota-modulo" id={`${idPrefisso}-nota`} role="status">
          Il modulo non è ancora attivo: il messaggio non viene inviato.
        </p>
      </form>
    </div>
  );
}
