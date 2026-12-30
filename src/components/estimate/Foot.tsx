import type { View } from "@/lib/estimate/schema";
import { mailOf, telOf } from "@/lib/estimate/person";
import { Icon } from "./Icon";
import type { Text } from "./text";
import { Wordmark } from "./Wordmark";

/** The website's own pages, in the page's language. A new tab, and it is not told where he came from. */
const site = (page: "privacy" | "terms", lang: Text["lang"]) => ({
  href: `${lang === "en" ? "" : `/${lang}`}/${page}`,
  target: "_blank",
  rel: "noopener noreferrer",
});

/** What he can press where there is something to press, otherwise what the contractor wrote. */
function Way({ href, said, icon }: { href: string | null; said?: string; icon: "phone" | "mail" }) {
  if (!said) return null;
  const shown = <bdi>{said}</bdi>;
  if (!href) return <span>{shown}</span>;
  return (
    <a href={href}>
      <i>
        <Icon name={icon} />
      </i>
      {shown}
    </a>
  );
}

interface Props {
  company: View["company"];
  text: Text;
  /** Without it there is nothing to report from here. */
  onReport?: () => void;
  /** Why a report did not go out, told here once its panel is closed. */
  problem?: string;
}

/** The end of the page: who sent this and how to reach them, our links, and who made it. */
export function Foot({ company, text: { w, lang }, onReport, problem }: Props) {
  return (
    <footer>
      <div className="cols">
        <b className="co">
          <bdi>{company.name}</bdi>
        </b>
        <div className="ways">
          <Way href={telOf(company.phone)} said={company.phone} icon="phone" />
          <Way href={mailOf(company.email)} said={company.email} icon="mail" />
        </div>
        <div className="ln">
          {onReport && (
            <button type="button" onClick={onReport}>
              {w.rep}
            </button>
          )}
          <a {...site("privacy", lang)}>{w.priv}</a>
          <a {...site("terms", lang)}>{w.terms}</a>
        </div>
      </div>
      {problem && (
        <p className="err" role="alert">
          {problem}
        </p>
      )}
      {/* Read aloud once, as one line. */}
      <p className="sr">{w.made}</p>
      <p className="mk" aria-hidden="true">
        {w.made.replace("Stroyka", "").trim()}
      </p>
      {/* On a phone. textLength: exactly the width of the page, whatever font is there. */}
      <svg className="wm" viewBox="0 0 400 74" aria-hidden="true">
        <text x="-1.3" y="73" textLength="400.7" lengthAdjust="spacingAndGlyphs">
          STROYKA
        </text>
      </svg>
      <Wordmark />
    </footer>
  );
}
