import { telOf } from "@/lib/estimate/person";
import type { View } from "@/lib/estimate/schema";
import { Icon } from "./Icon";
import { Pull } from "./Pull";
import type { Text } from "./text";

/** Who sent this, and a button to call them when they gave a number. */
export function Top({ company, text }: { company: View["company"]; text: Text }) {
  const tel = telOf(company.phone);
  return (
    <div className="top">
      <b>
        <bdi>{company.name}</bdi>
      </b>
      {tel && (
        <Pull className="call" href={tel} label={text.plain(text.w.call)}>
          <Icon name="phone" />
          <em>{company.phone}</em>
        </Pull>
      )}
    </div>
  );
}
