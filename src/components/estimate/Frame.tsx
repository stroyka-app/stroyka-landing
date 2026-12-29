import type { ReactNode } from "react";
import { pageFonts } from "./fonts";
import "./css/base.css";
import "./css/sky.css";
import "./css/page.css";
import "./css/cards.css";
import "./css/panel.css";
import "./css/done.css";
import "./css/foot.css";
import "./css/wide.css";
import "./css/small.css";
import "./css/life.css";
import "./css/still.css";

/** Fonts and styles of the client's page, for the page and for its error screen. */
export const Frame = ({ children }: { children: ReactNode }) => <div className={`est ${pageFonts}`}>{children}</div>;
