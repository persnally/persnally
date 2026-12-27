"use client";

import { useEffect } from "react";

/* The page's only script, ported from the approved static build (site.js).
   With no JS, reduced motion or ?still, every picture shows its end state. */
export default function Effects() {
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const still = reduce || /[?&]still\b/.test(location.search);
    const observers: IntersectionObserver[] = [];
    const timers: number[] = [];
    const observe = (cb: IntersectionObserverCallback, opts?: IntersectionObserverInit) => {
      const io = new IntersectionObserver(cb, opts);
      observers.push(io);
      return io;
    };

    // Each picture plays its steps once when scrolled into view: [data-s] appears, [data-x] fades out.
    const count = (e: HTMLElement) => {
      const a = +(e.dataset.from ?? 0), b = +(e.dataset.count ?? 0), t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / 900);
        e.textContent = String(Math.round(a + (b - a) * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const play = (f: HTMLElement) => {
      const ms = +(f.dataset.ms ?? 0) || 900;
      const steps = [...f.querySelectorAll<HTMLElement>("[data-s],[data-x]")].map((e) => +(e.dataset.s || e.dataset.x || 0));
      const n = Math.max(0, ...steps);
      for (let k = 1; k <= n; k++)
        timers.push(window.setTimeout(() => {
          f.querySelectorAll(`[data-s="${k}"]`).forEach((e) => e.classList.add("in"));
          f.querySelectorAll(`[data-x="${k}"]`).forEach((e) => e.classList.add("out"));
          f.querySelectorAll<HTMLElement>(`[data-count][data-at="${k}"]`).forEach(count);
        }, (k - 1) * ms));
    };
    if (!still) {
      const io = observe((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); play(e.target as HTMLElement); } }), { threshold: 0.35 });
      document.querySelectorAll<HTMLElement>("[data-play]").forEach((f) => {
        f.classList.add("pl");
        f.querySelectorAll<HTMLElement>("[data-count]").forEach((e) => { e.textContent = e.dataset.from ?? ""; });
        io.observe(f);
      });
    }

    // PowerShell has its own installer; the bash line does not run there.
    if (/Windows/.test(navigator.userAgent)) {
      const sh = "curl -fsSL https://persnally.com/install.sh | bash";
      const ps = "irm https://persnally.com/install.ps1 | iex";
      ["cmd-top", "cmd", "cmd-price"].forEach((id) => { const e = document.getElementById(id); if (e) e.textContent = ps; });
      const ask = document.getElementById("prompt");
      if (ask) ask.textContent = (ask.textContent ?? "").replace(sh, `${ps} in PowerShell`).replace("~/.local/bin/persnally", "persnally");
    }

    // Copy buttons: the button turns to its Copied state; the status line speaks it.
    const toast = document.getElementById("toast");
    const onCopy = async (ev: Event) => {
      const b = ev.currentTarget as HTMLElement;
      const src = document.getElementById(b.dataset.copy ?? "");
      if (!src || !toast) return;
      let ok = true;
      try {
        await navigator.clipboard.writeText(src.textContent ?? "");
      } catch {
        const r = document.createRange();
        r.selectNodeContents(src);
        const g = getSelection();
        g?.removeAllRanges();
        g?.addRange(r);
        ok = false;
      }
      toast.textContent = ok ? "Copied" : "Copy blocked: the line is selected, copy it";
      if (!ok) return;
      b.classList.add("done");
      b.setAttribute("aria-label", "Copied");
      window.clearTimeout(resets.get(b));
      const t = window.setTimeout(() => { b.classList.remove("done"); b.setAttribute("aria-label", labels.get(b) ?? ""); toast.textContent = ""; }, 1600);
      resets.set(b, t);
      timers.push(t);
    };
    const buttons = [...document.querySelectorAll<HTMLElement>(".copy")];
    // Read once at bind time: a second click inside 1.6s would otherwise save "Copied" as the label.
    const labels = new Map(buttons.map((b) => [b, b.getAttribute("aria-label") ?? ""]));
    const resets = new Map<HTMLElement, number>();
    buttons.forEach((b) => b.addEventListener("click", onCopy));

    // The compact bar shows once the fold's own nav has scrolled away.
    const pin = document.getElementById("pin");
    const foldNav = document.querySelector(".fold nav");
    if (pin && foldNav)
      observe(([e]) => {
        const on = !e.isIntersecting;
        pin.classList.toggle("on", on);
        pin.inert = !on;
        pin.setAttribute("aria-hidden", String(!on));
      }).observe(foldNav);

    // Glyphs draw on, and each product window settles, once when scrolled into view.
    if (!still) {
      const gio = observe((es) => es.forEach((e) => { if (e.isIntersecting) { gio.unobserve(e.target); e.target.classList.add("on"); } }), { threshold: 0.4 });
      document.querySelectorAll(".gl").forEach((g) => {
        const els = [...g.querySelectorAll<SVGElement>("path,rect,circle")];
        els.forEach((e, i) => { e.style.transitionDelay = Math.round((i * 300) / els.length) + "ms"; });
        g.classList.add("arm");
        gio.observe(g);
      });
      const pio = observe((es) => es.forEach((e) => { if (e.isIntersecting) { pio.unobserve(e.target); e.target.classList.add("on"); } }), { threshold: 0.3 });
      document.querySelectorAll(".pmo").forEach((f) => { f.classList.add("arm"); pio.observe(f); });
    }

    return () => {
      observers.forEach((o) => o.disconnect());
      timers.forEach(clearTimeout);
      buttons.forEach((b) => b.removeEventListener("click", onCopy));
    };
  }, []);

  return null;
}
