"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { LOOK_QUERY } from "@/lib/estimate/look";
import type { View } from "@/lib/estimate/schema";
import { Done } from "./Done";
import { Edges } from "./Edges";
import { Foot } from "./Foot";
import { House } from "./House";
import { Moment, type Spot } from "./Moment";
import { joined } from "./joined";
import { EASE, useCalm } from "./motion";
import { NotNow } from "./NotNow";
import { Notice } from "./Notice";
import { Panel } from "./Panel";
import { PriceCard } from "./PriceCard";
import { Pull } from "./Pull";
import { Report } from "./Report";
import { Rise } from "./Rise";
import { Sign } from "./Sign";
import { Steps } from "./Steps";
import { Talk } from "./Talk";
import { textOf } from "./text";
import { Top } from "./Top";
import { useAnswers } from "./useAnswers";
import { useEstimate } from "./useEstimate";
import { useReport } from "./useReport";
import { useSeen } from "./useSeen";
import { useWriting } from "./useWriting";
import { Work } from "./Work";

/** How much stands in the header decides how soon it gives way on a low screen (css/small.css). */
const heroOf = (title: string, { company, snapshot: { client } }: View) => {
  const long = title.length > 44;
  const full = long || title.length > 20 || company.name.length > 26 || (client.address ?? "").length > 34;
  return `hero${full ? " full" : ""}${long ? " long" : ""}`;
};

type Open = "sign" | "no" | "report" | null;

interface Props {
  code: string;
  first: View;
  /** The contractor's own look (look.ts): no visit is told and nothing can be sent. */
  look?: boolean;
}

export function Estimate({ code, first, look = false }: Props) {
  const { view, gone, ...page } = useEstimate(code, first);
  // For css/still.css: from here on the scripts look after what moves.
  useEffect(() => {
    document.documentElement.dataset.live = "";
  }, []);
  useEffect(() => {
    document.documentElement.lang = view.snapshot.reads;
  }, [view.snapshot.reads]);
  useSeen(code, view.version, gone || look);
  if (gone) return <Notice kind="gone" lang={view.snapshot.reads} instead />;
  return (
    <MotionConfig reducedMotion="user">
      <Page code={code} look={look} view={view} {...page} />
    </MotionConfig>
  );
}

interface PageProps extends Omit<ReturnType<typeof useEstimate>, "gone"> {
  code: string;
  look: boolean;
}

function Page({ code, look, view, ...page }: PageProps) {
  const { busy } = page;
  const text = textOf(view);
  const { w, say, paper } = text;
  const calm = useCalm();
  const writing = useWriting();
  const { state, version, snapshot: s } = view;
  const approved = state === "approved";
  const expired = state === "expired";

  const [open, setOpen] = useState<Open>(null);
  const [playing, setPlaying] = useState(false);
  const [cameNow, setCameNow] = useState(false);
  const pressed = useRef<Spot | null>(null);
  const opener = useRef<Element | null>(null);
  const talk = useRef<HTMLElement>(null);
  const card = useRef<HTMLElement>(null);
  const mine = useAnswers(view, text, page);
  const report = useReport(code, text);

  // What the server says has changed: the page follows in the same render.
  const [last, setLast] = useState({ state, version });
  if (last.state !== state || last.version !== version) {
    setLast({ state, version });
    const nowApproved = approved && last.state !== "approved";
    if (nowApproved) setCameNow(true);
    // Something newer than the approval came while it was being shown: the page says that instead.
    if (nowApproved || !approved) setPlaying(nowApproved && !calm);
    // After a "not now" he can still sign. In every other case the form is about an older page.
    if (nowApproved || open === "no" || (open === "sign" && !(state === "declined" && last.version === version))) {
      setOpen(null);
    }
  }
  const arrived = useRef({ state, version });
  useEffect(() => {
    const before = arrived.current;
    arrived.current = { state, version };
    if (state === "approved" && before.state !== "approved") {
      if (calm) window.scrollTo(0, 0);
    } else if (before.version !== version || (state !== before.state && state !== "open")) {
      card.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    }
  }, [state, version, calm]);

  const show = (what: Open) => {
    opener.current = document.activeElement;
    if (what === "report") report.again();
    setOpen(what);
  };

  const done = approved && !playing;
  const copyHref = `/e/${code}/copy${look ? LOOK_QUERY : ""}`;
  // An answer that failed after its panel was closed is told here, by the buttons.
  const problem =
    mine.failed.date ?? (open === "sign" ? undefined : mine.failed.sign) ?? (open === "no" ? undefined : mine.failed.no);
  const buttons = look ? null : (
    <>
      {problem && (
        <p className="err" role="alert">
          {problem}
        </p>
      )}
      {expired ? (
        <Pull
          className="go"
          busy={busy}
          onClick={() => {
            if (busy) return;
            talk.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
            mine.askDate();
          }}
        >
          {w.expB}
        </Pull>
      ) : (
        <Pull className="go" onClick={() => show("sign")}>
          {say(w.go)}
        </Pull>
      )}
      {state === "open" && (
        <Pull className="quiet" onClick={() => show("no")}>
          {w.no}
        </Pull>
      )}
    </>
  );

  return (
    <>
      <div className={`page${done ? " yes" : problem ? " told" : ""}${writing ? " writing" : ""}${look ? " look" : ""}`} inert={(playing && approved) || open !== null}>
        {look && <p className="looking">{w.look}</p>}
        {done ? (
          <Done view={view} text={text} copyHref={copyHref} focus={cameNow} />
        ) : (
          <header className={heroOf(paper.title, view)}>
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
                    <dd>
                      <bdi>{s.client.name}</bdi>
                    </dd>
                  </div>
                )}
                {s.client.address && (
                  <div>
                    <dt>{w.at}</dt>
                    <dd>
                      <bdi>{s.client.address}</bdi>
                    </dd>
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
              <Work text={text} was={view.was} done={approved || look} busy={busy} lines={mine.lines} />
              {paper.excluded.length > 0 && (
                <div className="out">
                  <h3>{w.out}</h3>
                  <p>{joined(paper.excluded, ", ")}</p>
                </div>
              )}
            </motion.section>
            {!approved && !expired && <Steps text={text} talked={view.chat.length > 0} />}
            <Talk
              ref={talk}
              view={view}
              text={text}
              draft={mine.draft}
              moved={mine.moved}
              asides={mine.asides}
              onDraft={mine.write}
              onSend={look ? undefined : mine.talk}
              busy={busy}
              error={mine.failed.talk}
            />
          </main>
        </div>
        <Foot
          company={view.company}
          text={text}
          onReport={look ? undefined : () => show("report")}
          problem={open !== "report" ? report.error?.why : undefined}
        />
        {!done && buttons && <div className="bar">{buttons}</div>}
        <Edges evening={approved} dim={open !== null} />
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
          <Panel key={open} onClose={() => setOpen(null)} closeLabel={w.close} opener={opener.current}>
            {open === "sign" && (
              <Sign
                text={text}
                value={mine.signing}
                onChange={mine.setSigning}
                onApprove={(from) => {
                  pressed.current = from;
                  mine.approve();
                }}
                busy={busy}
                error={mine.failed.sign}
                clientName={s.client.name}
              />
            )}
            {open === "no" && (
              <NotNow
                text={text}
                value={mine.declining}
                onChange={mine.setDeclining}
                onSend={mine.decline}
                busy={busy}
                error={mine.failed.no}
              />
            )}
            {open === "report" && <Report text={text} report={report} onDone={() => setOpen(null)} />}
          </Panel>
        )}
      </AnimatePresence>
    </>
  );
}
