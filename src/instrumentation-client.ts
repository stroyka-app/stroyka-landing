import { initBotId } from "botid/client/core";
import { isEstimatePath } from "@/lib/estimate/path";

// Vercel BotID, Basic level (free on Hobby, no keys). Every path listed here
// must call checkBotId() on the server, and every checkBotId() route must be
// listed here, or real visitors are refused as bots.
// Not on a client's estimate: nothing but the page itself runs there.
if (!isEstimatePath(window.location.pathname)) {
  initBotId({
    protect: [
      { path: "/api/demo", method: "POST" },
      { path: "/api/create-checkout-session", method: "POST" },
    ],
  });
}
