import Footer from "../_landing/sections/Footer";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import "../_landing/privacy.css";

// A page-level openGraph replaces the root one, file-convention image included.
const image = { width: 1200, height: 630, alt: "So every AI finally knows you. Read by Claude Code, Claude Desktop, Cursor, Codex, Gemini CLI, Windsurf, Zed and VS Code." };

export const metadata: Metadata = {
  title: "Where your data lives · Persnally",
  description: "State lives in ~/.persnally, in one SQLite file. There is no Persnally cloud.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    url: "/privacy",
    siteName: "Persnally",
    locale: "en_US",
    images: [{ url: "/opengraph-image.png", ...image }],
    title: "Where your data lives · Persnally",
    description: "State lives in ~/.persnally, in one SQLite file. There is no Persnally cloud.",
  },
  twitter: {
    card: "summary_large_image",
    images: [{ url: "/twitter-image.png", ...image }],
    title: "Where your data lives · Persnally",
    description: "State lives in ~/.persnally, in one SQLite file. There is no Persnally cloud.",
  },
};

export default function Privacy() {
  return (
    <div className="privacy">
      <a className="skip" href="#doc">Skip to content</a>
      <header className="box">{" "}<nav className="top" aria-label="Main">{" "}<Link className="brand" href="/" aria-label="Persnally, home"><Image loading="eager" src="/design/mark.svg" alt="" width="30" height="30" className="knot" />persnally</Link>{" "}<ul><li><Link href="/#how">How it works</Link></li><li><Link href="/#pricing">Pricing</Link></li><li className="keep"><Link href="/#install">Install</Link></li><li><Link href="/privacy" aria-current="page">Privacy</Link></li><li className="keep"><a href="https://github.com/persnally/persnally" rel="noopener">GitHub</a></li></ul>{" "}</nav>{" "}</header>
      <main id="doc" className="doc box">{" "}<h1 id="top">Where your data lives</h1>{" "}<p className="lede">Persnally builds a model of you from your own AI history, on your machine, and every AI you use reads it. There is no Persnally cloud.</p>{" "}<p className="meta">Last updated: 27 December 2026 · v3.4.0</p>{" "}<div className="cols">{" "}<nav aria-label="On this page">{" "}<ol className="toc">{" "}<li><a href="#stays">What stays on your machine</a></li>{" "}<li><a href="#leaves">What leaves, and when</a></li>{" "}<li><a href="#ping">The anonymous funnel ping</a></li>{" "}<li><a href="#reads">Who reads it</a></li>{" "}<li><a href="#delete">How delete works</a></li>{" "}<li><a href="#licence">The licence</a></li>{" "}</ol>{" "}</nav>{" "}<div className="text">{" "}<section aria-labelledby="stays">{" "}<h2 id="stays">What stays on your machine</h2>{" "}<p>{"State lives in "}<code>~/.persnally</code>{". Everything is in one SQLite file, "}<code>~/.persnally/persnally.db</code>.</p>{" "}<p>{"Structured signals only. Raw conversations are never stored, only "}<code>{"{ topic, weight, intent, sentiment, category, \u2026 }"}</code>{" and pointers to where each signal came from."}</p>{" "}<p>Persnally runs on your machine, loopback only. Serving context to an AI never calls a model: it’s instant, free, and works offline. Models run only at import and synthesis.</p>{" "}<p>In Claude Code, the SessionStart hook injects your context at the start of every session. It is a local read: no model call, no network.</p>{" "}<p className="limit">The file on disk is not encrypted. No encryption at rest is a known gap, acceptable while everything is local.</p>{" "}</section>{" "}<section aria-labelledby="leaves">{" "}<h2 id="leaves">What leaves, and when</h2>{" "}<p>Extraction runs fully offline with Ollama, or through your own key. Either way, nothing leaves your machine except the text you choose to send to the model you chose, at import and synthesis.</p>{" "}<p>{"One exception at query time: "}<code>persnally_ask</code>{" answers a question about you with a confidence score, or defers to asking you directly. It reasons over your history when an AI asks, using the model you chose, so it is rate-limited and never on the session-start path."}</p>{" "}<p>There is no Persnally cloud.</p>{" "}<p>Pro is coming later and is not live. Its zero-setup inference sees text in transit only and never stores it. Our services never hold your data at rest in the clear, that is, stored unencrypted on someone else’s server.</p>{" "}</section>{" "}<section aria-labelledby="ping">{" "}<h2 id="ping">The anonymous funnel ping</h2>{" "}<p><code>persnally metrics on|off</code>{" turns an anonymous funnel ping on or off. It is off by default, and it shows exactly what is sent."}</p>{" "}<p>One ping per stage. This is the whole payload:</p>{" "}<pre><code>{"{\"id\": \"<random uuid>\", \"stage\": \"installed|activated|returned|week2\", \"v\": \"<version>\"}"}</code></pre>{" "}<p>This website is separate from the app. It counts page views and the links and buttons you click with OpenPanel. None of your Persnally data is in it.</p>{" "}</section>{" "}<section aria-labelledby="reads">{" "}<h2 id="reads">Who reads it</h2>{" "}<p>Context reads leave a receipt. The read log records what your AIs read about you through Persnally’s tools and the session-start hook; the dashboard’s Access area shows who reads it, and what. A client that asks the local API for your topics or profile directly is not logged, and a receipt that fails to write does not stop the read.</p>{" "}<p><code>{"persnally scope <client> <categories>"}</code>{" limits what a client can read."}</p>{" "}</section>{" "}<section aria-labelledby="delete">{" "}<h2 id="delete">How delete works</h2>{" "}<p><code>{"persnally forget <topic> | --all | --batch <id> | --style <dim> <pattern>"}</code>{" hard-deletes events, then rebuilds. "}<code>--all</code>{" leaves nothing behind. A topic goes with every claim from the conversations it came up in, any other claim that names it, and the patterns the nightly pass drew from them. One limit: a claim from a chat app’s memory summary belongs to no conversation, so it goes only if it names the topic. A batch removes that import’s events and the patterns drawn from them. Either way the written profile is dropped too, and the next synthesis writes a new one from what is left. A style keeps one record of the pattern you forgot, so it is not learned again."}</p>{" "}<p>In the dashboard, the delete button means it.</p>{" "}<p>{"Take everything with you: "}<code>persnally export [--md]</code>{" writes JSON, or a readable portrait. "}<code>persnally export --md --public</code>{" is the portrait you can post, with finance, health and lifestyle stripped. A category is not a guarantee, so read it before you post."}</p>{" "}</section>{" "}<section aria-labelledby="licence">{" "}<h2 id="licence">The licence</h2>{" "}<p>Persnally is source-available under FSL-1.1-MIT. You can read, run and change it; you can’t sell a competing service with it; each release turns MIT two years later.</p>{" "}<p><a href="https://github.com/persnally/persnally/blob/main/LICENSE" rel="noopener">Read the licence</a>{" \u00b7 "}<a href="https://github.com/persnally/persnally" rel="noopener">Read the source</a></p>{" "}</section>{" "}<p className="ask-q">{"Questions? "}<a href="https://github.com/persnally/persnally/issues" rel="noopener">Open an issue</a>.</p>{" "}</div>{" "}</div>{" "}</main>
      <Footer current="privacy" />
    </div>
  );
}
