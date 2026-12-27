/** Pagina fissa non ancora scritta nel CMS. */
export function PaginaInPreparazione({
  titolo,
  testo,
}: Readonly<{ titolo: string; testo: string }>) {
  return (
    <article className="max-w-2xl mx-auto py-8 text-center">
      <h1 className="text-3xl sm:text-4xl font-bold">{titolo}</h1>
      <p className="mt-6 text-lg leading-relaxed opacity-80">{testo}</p>
      <p className="mt-10">
        <a href="/" className="underline underline-offset-4">Torna alla home</a>
      </p>
    </article>
  );
}
