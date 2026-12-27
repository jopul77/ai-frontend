"use client";

import { useEffect } from "react";

/** Blocchi che compaiono gradualmente mentre la pagina scorre. */
const DA_RIVELARE = ".sec .eyebrow,.sec h2,.story,.ask,.why>div,#contatti .sub,#contatti form";

/**
 * Effetti di scorrimento del tema: comparsa graduale dei blocchi (classi "rv"
 * e "in" del foglio di stile), barra di avanzamento, ombra dell'intestazione e
 * lieve spostamento del ritratto. Ciò che è già visibile al caricamento resta
 * fermo, per non farlo sparire e riapparire.
 */
export function Effetti() {
  useEffect(() => {
    const radice = document.querySelector<HTMLElement>(".tema-consigliere");
    const pagina = document.getElementById("page");
    if (!radice || !pagina) return;

    // comparsa graduale
    const selettore = DA_RIVELARE.split(",").map((s) => `#page ${s}`).join(",");
    const blocchi = Array.from(radice.querySelectorAll<HTMLElement>(selettore)).filter(
      (b) => b.getBoundingClientRect().top > window.innerHeight * 0.94,
    );
    for (const b of blocchi) {
      const posto = b.parentElement ? Array.from(b.parentElement.children).indexOf(b) : 0;
      b.style.setProperty("--d", `${Math.min(posto, 4) * 0.1}s`);
      b.classList.add("rv");
    }
    radice.classList.add("js");
    const osservatore =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (voci) => {
              for (const v of voci) {
                if (v.isIntersecting) {
                  v.target.classList.add("in");
                  osservatore?.unobserve(v.target);
                }
              }
            },
            { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
          )
        : null;
    for (const b of blocchi) {
      if (osservatore) osservatore.observe(b);
      else b.classList.add("in");
    }

    // barra, ombra dell'intestazione, ritratto
    const barra = radice.querySelector<HTMLElement>(".progress");
    const intestazione = radice.querySelector<HTMLElement>(".nav");
    const ritratto = radice.querySelector<HTMLElement>(".hero-img img");
    let inAttesa = false;
    const aggiorna = () => {
      inAttesa = false;
      if (pagina.classList.contains("shrunk")) return;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (barra) barra.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
      intestazione?.classList.toggle("scrolled", y > 10);
      if (ritratto && y < window.innerHeight && window.innerWidth > 900) {
        ritratto.style.transform = `translateY(${y * 0.08}px) scale(1.04)`;
      }
    };
    const suScorrimento = () => {
      if (!inAttesa) {
        inAttesa = true;
        requestAnimationFrame(aggiorna);
      }
    };
    window.addEventListener("scroll", suScorrimento, { passive: true });
    aggiorna();

    return () => {
      window.removeEventListener("scroll", suScorrimento);
      osservatore?.disconnect();
      for (const b of blocchi) b.classList.remove("rv", "in");
      radice.classList.remove("js");
    };
  }, []);

  return <div className="progress" aria-hidden="true" />;
}
