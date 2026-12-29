"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { wasSaid } from "@/lib/estimate/paper";
import { nameToSign } from "@/lib/estimate/person";
import type { View } from "@/lib/estimate/schema";
import { fitSignature } from "@/lib/estimate/signature";
import { Done } from "./Done";
import { House } from "./House";
import { Moment, type Spot } from "./Moment";
import { EASE, useCalm } from "./motion";
import { NotNow, type Declining } from "./NotNow";
import { Notice } from "./Notice";
import { Panel } from "./Panel";
import { PriceCard } from "./PriceCard";
import { Pull } from "./Pull";
import { Report } from "./Report";
import { Rise } from "./Rise";
import { Sign, type Signing } from "./Sign";
import { Steps } from "./Steps";
import { Talk } from "./Talk";
import { textOf } from "./text";
import { Top } from "./Top";
import { useEstimate, type Sent } from "./useEstimate";
import { useSeen } from "./useSeen";
import { Work } from "./Work";

type Open = "sign" | "no" | "report" | null;

export function Estimate({ code, first }: { code: string; first: View }) {
  const { view, gone, busy, answer } = useEstimate(code, first);
  // For css/still.css: from here on the scripts look after what moves.
  useEffect(() => {
    document.documentElement.dataset.live = "";
  }, []);
  useEffect(() => {
    document.documentElement.lang = view.snapshot.reads;
  }, [view.snapshot.reads]);
  useSeen(code, view.version, gone);
  if (gone) return <Notice kind="gone" lang={view.snapshot.reads} />;
  return (
    <MotionConfig reducedMotion="user">
      <Page code={code} view={view} busy={busy !== null} answer={answer} />
    </MotionConfig>
  );
}

interface PageProps {
  code: string;
  view: View;
  busy: boolean;
  answer: ReturnType<typeof useEstimate>["answer"];
}

function Page({ code, view, busy, answer }: PageProps) {
  const text = textOf(view);
  const { w, say, paper } = text;
  const calm = useCalm();
  const { state, version, snapshot: s } = view;
  const approved = state === "approved";
  const expired = state === "expired";

  const [open, setOpen] = useState<Open>(null);
  const [error, setError] = useState<string>();
  const [signing, setSigning] = useState<Signing>({
    name: nameToSign(s.client.name), lines: [], typed: false, words: "", withWords: false,
  });
  const [declining, setDeclining] = useState<Declining>({ reason: null, words: "" });
  const [draft, setDraft] = useState("");
  const [talkError, setTalkError] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [cameNow, setCameNow] = useState(false);
  const pressed = useRef<Spot | null>(null);
  const talk = useRef<HTMLElement>(null);
  const card = useRef<HTMLElement>(null);

  // What the server says has changed: the page follows in the same render.
  const [last, setLast] = useState({ state, version });
  if (last.state !== state || last.version !== version) {
    setLast({ state, version });
    if (approved && last.state !== "approved") {
      setOpen(null);
      setPlaying(!calm);
      setCameNow(true);
    } else if (open === "sign" || open === "no") {
      setOpen(null);
    }
    // The name stays; a signature belongs to the version it was drawn for.
    if (last.version !== version) setSigning({ ...signing, lines: [] });
  }
  const arrived = useRef({ state, version });
  useEffect(() => {
    const before = arrived.current;
    arrived.current = { state, version };
    const smooth = calm ? "auto" : "smooth";
    if (state === "approved" && before.state !== "approved") {
      if (calm) window.scrollTo(0, 0);
    } else if (before.version !== version || (state !== before.state && state !== "open")) {
      card.current?.scrollIntoView({ behavior: smooth, block: "center" });
    }
  }, [state, version, calm]);

  const show = (what: Open) => {
    setError(undefined);
    setOpen(what);
  };
  /** The words for an answer that did not go through. */
  const why = ({ reply }: Sent) => (reply === "slow_down" ? w.slow : w.notSent);

  const approve = async (from: Spot) => {
    pressed.current = from;
    setError(undefined);
    const { name, lines, typed, words } = signing;
    const sent = await answer({
      do: "approve",
      version,
      name: name.trim(),
      ...(typed ? {} : { signature: fitSignature(lines) }),
      ...(words.trim() ? { words } : {}),
    });
    if (sent.reply !== "waiting" && sent.now?.state !== "approved") setError(why(sent));
  };
  const decline = async () => {
    setError(undefined);
    const sent = await answer({
      do: "decline",
      version,
      ...(declining.reason ? { reason: declining.reason } : {}),
      ...(declining.words.trim() ? { words: declining.words } : {}),
    });
    const saved = sent.now?.state === "declined" && (sent.reply === "ok" || sent.reply === "already" || state !== "declined");
    if (saved) setOpen(null);
    else if (sent.reply !== "waiting") setError(why(sent));
  };
  /** True when it is with the contractor; the words for the reader when not. */
  const ask = async (words: string, line?: string): Promise<true | string> => {
    const sent = await answer({ do: "ask", version, text: words, ...(line ? { line } : {}) });
    if (sent.reply === "waiting") return "";
    if (sent.reply === "ok" || (sent.now && wasSaid(view, sent.now, words, line))) return true;
    return why(sent);
  };
  const askInTalk = async (words: string) => {
    if (busy || !words.trim()) return;
    setTalkError(undefined);
    setDraft(words);
    const result = await ask(words);
    if (result === true) setDraft("");
    else setTalkError(result || undefined);
  };

  const done = approved && !playing;
  const copyHref = `/e/${code}/copy`;
  const buttons = expired ? (
    <Pull
      className="go"
      busy={busy}
      onClick={() => {
        talk.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
        void askInTalk(w.expM);
      }}
    >
      {w.expB}
    </Pull>
  ) : (
    <>
      <Pull className="go" onClick={() => show("sign")}>
        {say(w.go)}
      </Pull>
      {state === "open" && (
        <Pull className="quiet" onClick={() => show("no")}>
          {w.no}
        </Pull>
      )}
    </>
  );

  return (
    <>
      <div className={done ? "page yes" : "page"} inert={playing}>
        {done ? (
          <Done view={view} text={text} copyHref={copyHref} focus={cameNow} />
        ) : (
          <header className={paper.title.length > 44 ? "hero long" : "hero"}>
            <House />
            <Top company={view.company} text={text} />
            <div className="head">
              <Rise text={paper.title || w.doc} delay={0.15} />
              <motion.dl
                className="mv"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1, delay: 0.7 }}
              >
                {s.client.name && (
                  <div>
                    <dt>{w.for}</dt>
                    <dd>{s.client.name}</dd>
                  </div>
                )}
                {s.client.address && (
                  <div>
                    <dt>{w.at}</dt>
                    <dd>{s.client.address}</dd>
                  </div>
                )}
              </motion.dl>
            </div>
          </header>
        )}
        <div className="body">
          {!done && (
            <PriceCard ref={card} view={view} text={text}>
              {buttons}
            </PriceCard>
          )}
          <main>
            <motion.section
              className="mv"
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "0px 0px -8% 0px" }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              <h2>{w.work}</h2>
              <Work text={text} was={view.was} done={approved} busy={busy} onAsk={ask} />
              {!!s.tax && (
                <p className="tax">
                  <span>{w.tax}</span>
                  <b>{text.money(s.tax)}</b>
                </p>
              )}
              {paper.excluded.length > 0 && (
                <div className="out">
                  <h3>{w.out}</h3>
                  <p>{paper.excluded.join(", ")}</p>
                </div>
              )}
            </motion.section>
            {!approved && !expired && <Steps text={text} />}
            <Talk
              ref={talk}
              view={view}
              text={text}
              draft={draft}
              onDraft={setDraft}
              onSend={() => askInTalk(draft)}
              busy={busy}
              error={talkError}
            />
            <footer>
              <span>{w.made}</span>
              <button type="button" onClick={() => show("report")}>
                {w.rep}
              </button>
            </footer>
          </main>
        </div>
        {!done && <div className="bar">{buttons}</div>}
      </div>
      {playing && approved && (
        <Moment
          from={pressed.current}
          onEnd={() => {
            setPlaying(false);
            window.scrollTo(0, 0);
          }}
        >
          <Done view={view} text={text} copyHref={copyHref} play />
        </Moment>
      )}
      <AnimatePresence>
        {open && (
          <Panel key={open} onClose={() => setOpen(null)} closeLabel={w.close}>
            {open === "sign" && (
              <Sign
                text={text}
                value={signing}
                onChange={setSigning}
                onApprove={approve}
                busy={busy}
                error={error}
                clientName={s.client.name}
              />
            )}
            {open === "no" && (
              <NotNow text={text} value={declining} onChange={setDeclining} onSend={decline} busy={busy} error={error} />
            )}
            {open === "report" && <Report code={code} text={text} onDone={() => setOpen(null)} />}
          </Panel>
        )}
      </AnimatePresence>
    </>
  );
}
