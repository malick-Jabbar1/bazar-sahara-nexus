export type PromotionActivityKind = "view" | "click";

/** One receipt per mounted Dashboard display; retries reuse the same server deduplication ID. */
export function createPromotionActivity(send: (kind: PromotionActivityKind) => Promise<boolean>) {
  let viewed = false;
  let clicked = false;
  let chain = Promise.resolve();
  const record = (kind: PromotionActivityKind) => {
    chain = chain.then(async () => {
      if (!viewed) viewed = await send("view");
      if (kind === "click" && viewed && !clicked) clicked = await send("click");
    }).catch(() => { /* Ads must never prevent Dashboard use or navigation. */ });
    return chain;
  };
  return { record };
}