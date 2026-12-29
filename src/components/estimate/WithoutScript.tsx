import type { View } from "@/lib/estimate/schema";
import type { Text } from "./text";

/** With scripts switched off nothing can be sent from here, so it says whom to call. */
export function WithoutScript({ company, text }: { company: View["company"]; text: Text }) {
  const reach = company.phone || company.email;
  return (
    <noscript>
      <p className="news">{reach ? text.say(text.w.noJs, { r: reach }) : text.w.noJs0}</p>
    </noscript>
  );
}
