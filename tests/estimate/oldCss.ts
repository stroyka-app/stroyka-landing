import { parse, type AtRule, type Container, type Declaration, type Rule } from "postcss";

// What Safari 15.0 would drop from a stylesheet. The lists hold what the page uses and 15.0 knows
// (MDN's browser-compat-data, looked up 2026-12-29). Anything that is not on them is reported: look
// it up, then add it here or give it a fallback.

const KNOWN = new Set(
  `align-content align-items animation ascent-override background background-color border border-bottom border-collapse border-radius border-top bottom
  box-shadow box-sizing break-inside clip-path color content cursor descent-override display fill flex flex-direction
  flex-wrap font font-display font-family font-size font-stretch font-style font-variant-numeric font-variation-settings font-weight gap
  column-gap grid-column grid-row grid-template-columns height inset isolation justify-content justify-items justify-self left letter-spacing
  line-gap-override line-height list-style margin margin-block margin-bottom margin-left margin-top max-height max-width
  min-height min-width opacity order outline outline-color outline-offset overflow overflow-wrap padding padding-bottom
  padding-left padding-right padding-top place-items pointer-events position right row-gap scroll-padding size size-adjust src stroke
  stroke-dasharray stroke-linecap stroke-linejoin stroke-width text-align text-decoration text-decoration-color text-decoration-thickness text-transform
  text-underline-offset top touch-action transform transform-origin transition transition-delay unicode-range vector-effect vertical-align visibility
  white-space width word-break word-spacing z-index`.split(/\s+/),
);
/** Too new, and nothing is lost without them. container-type: the drawing stays as a scrap. */
const HARMLESS = new Set(["container-type", "overscroll-behavior", "resize", "scrollbar-width", "text-size-adjust", "text-wrap"]);
/** Known to 15.0 under the older name only, which has to stand in the same rule. */
const PREFIXED = new Set(["appearance", "backdrop-filter", "print-color-adjust", "user-select"]);

const FUNCTIONS = new Set(
  `blur calc clamp cubic-bezier env format inset linear-gradient local max min minmax radial-gradient repeat rgba rotate scale translateX translateY
  url var`.split(/\s+/),
);
const UNITS = new Set(["%", "ch", "deg", "em", "fr", "in", "ms", "px", "rem", "s", "vh", "vw"]);
const PSEUDOS = new Set(
  `:active :after :before :checked :disabled :empty :first-child :focus :focus-within :hover :last-child :not :nth-child :nth-last-child :root
  ::placeholder ::-moz-placeholder`.split(/\s+/),
);
const AT_RULES = new Set(["font-face", "keyframes", "media", "page", "supports"]);
/** The one container query: it hides a drawing that would be a scrap. */
const HARMLESS_CONTAINER = /^\(max-height: ?39px\)$/;
const NEW_VALUES: Record<string, RegExp> = { overflow: /\bclip\b/ };

const siblings = (d: Declaration): Declaration[] =>
  ((d.parent as Container | undefined)?.nodes ?? []).filter((n): n is Declaration => n.type === "decl");

function inDeclaration(d: Declaration): string[] {
  const { prop } = d;
  if (/^-(webkit|moz|ms)-/.test(prop)) return [];
  const value = d.value.replace(/"[^"]*"|'[^']*'|url\([^)]*\)/g, "");
  const names = [...value.matchAll(/([a-z][\w-]*)\(/gi)].map((m) => m[1]).filter((f) => !FUNCTIONS.has(f));
  const units = [...value.matchAll(/(?<![\w#-])[-+]?(?:\d+\.?\d*|\.\d+)([a-z]+|%)/gi)].map((m) => m[1]).filter((u) => !UNITS.has(u.toLowerCase()));
  const has = (other: string, said?: string) => siblings(d).some((s) => s.prop === other && (!said || s.value === said));
  const property =
    prop.startsWith("--") || KNOWN.has(prop) || HARMLESS.has(prop) || (PREFIXED.has(prop) && has(`-webkit-${prop}`));
  return [
    ...(property ? [] : [prop]),
    ...(prop === "unicode-range" ? [] : [...names.map((n) => `${prop}: ${n}()`), ...units.map((u) => `${prop}: unit ${u}`)]),
    ...(NEW_VALUES[prop]?.test(value) ? [`${prop}: ${value}`] : []),
    // 15.4. The older way to say the same has to stand beside it.
    ...(prop === "overflow-wrap" && value === "anywhere" && !has("word-break", "break-word") ? ["overflow-wrap: anywhere"] : []),
  ];
}

function inRule(rule: Rule): string[] {
  const parent = rule.parent as AtRule | undefined;
  if (parent?.type === "atrule" && parent.name === "keyframes") return [];
  const pseudos = (selector: string) => [...selector.matchAll(/::?[a-z-]+/g)].map((m) => m[0]);
  const visible = rule.selectors.filter((s) => s.includes(":focus-visible"));
  const having = rule.selectors.filter((s) => s.includes(":has("));
  return [
    ...(rule.selector.includes("&") || rule.nodes.some((n) => n.type === "rule") ? [`nested: ${rule.selector}`] : []),
    // 15.4: the browser's own ring stands in. But one unknown selector drops the whole rule.
    ...(visible.length > 0 && visible.length < rule.selectors.length ? [`:focus-visible not by itself: ${rule.selector}`] : []),
    // 15.4: the bar stays while a question is written. Not together with others either.
    ...(having.length > 0 ? [`:has: ${rule.selector}`] : []),
    ...pseudos(rule.selector).filter((p) => p !== ":focus-visible" && p !== ":has" && !PSEUDOS.has(p)),
  ];
}

/** 15.0 passes over a block for something it does not know: the same has to be said outside. */
function withoutFallback(block: AtRule, all: ReadonlySet<string>): string[] {
  const missing: string[] = [];
  block.walkDecls((d) => {
    const selector = (d.parent as Rule).selector;
    if (!all.has(`${selector}|${d.prop}`)) missing.push(`only in @supports ${block.params}: ${selector} ${d.prop}`);
  });
  return missing;
}

/** Everything in this stylesheet that Safari 15.0 drops and the page would miss. */
export function tooNew(css: string): string[] {
  const root = parse(css);
  const found: string[] = [];
  const outside = new Set<string>();
  const walk = (nodes: Container["nodes"] = []): void => {
    for (const node of nodes) {
      if (node.type === "decl") {
        found.push(...inDeclaration(node));
        const parent = node.parent;
        if (parent?.type === "rule") outside.add(`${(parent as Rule).selector}|${node.prop}`);
      } else if (node.type === "rule") {
        found.push(...inRule(node));
        walk(node.nodes);
      } else if (node.type === "atrule") {
        const fine = AT_RULES.has(node.name) || (node.name === "container" && HARMLESS_CONTAINER.test(node.params));
        if (!fine) found.push(`@${node.name} ${node.params}`);
        if (node.name === "media" && /[<>]/.test(node.params)) found.push(`@media ${node.params}`);
        if (node.name !== "supports") walk(node.nodes);
      }
    }
  };
  walk(root.nodes);
  root.walkAtRules("supports", (block) => {
    found.push(...withoutFallback(block, outside));
  });
  return found;
}
