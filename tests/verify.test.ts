import { expect, test } from "vitest";
import { verify } from "../lib/verify";

const req = "Build a modern website quickly";

test("fake quote becomes missing", () => {
  const [i] = verify([{ category: "budget", text: "$500", status: "confirmed", quote: "$500" }], req);
  expect(i.status).toBe("missing");
});
test("invented number is downgraded", () => {
  const [i] = verify([{ category: "pages", text: "5 pages", status: "confirmed", quote: "website" }], req);
  expect(i.status).toBe("unclear");
});
test("all checklist categories are present", () => {
  expect(verify([], req)).toHaveLength(7);
});
test("invented date is downgraded", () => {
  const [i] = verify([{ category: "deadline", text: "Friday", status: "confirmed", quote: "quickly" }], req);
  expect(i.status).toBe("unclear");
});
