import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("mescla classes e mantém a última conflitante", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("ignora valores falsos e arrays aninhados", () => {
    expect(cn(false, null, undefined, "flex", ["gap-2", ["items-center"]])).toBe(
      "flex gap-2 items-center",
    );
  });
});
