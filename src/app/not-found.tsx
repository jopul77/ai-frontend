/** Pagina non trovata: testo neutro, valido per ogni sito e ogni tema. */
export default function NonTrovata() {
  return (
    <section className="sec interna" style={{ padding: "96px 5vw", textAlign: "center" }}>
      <h1>Pagina non trovata</h1>
      <p style={{ margin: "16px 0 28px" }}>L&apos;indirizzo non esiste o la pagina è stata spostata.</p>
      <p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" style={{ textDecoration: "underline", fontWeight: 600 }}>Torna alla home</a>
      </p>
    </section>
  );
}
