import { Fragment } from "react";

/** Things people typed in one line, each kept to its own direction. */
export const joined = (parts: (string | undefined)[], between: string) =>
  parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && between}
      <bdi>{part}</bdi>
    </Fragment>
  ));
