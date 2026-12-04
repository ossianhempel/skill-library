import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SkillUsage } from "@skill-library/domain";
import { SkillUsagePanel } from "./components/skill-usage.js";

afterEach(() => cleanup());

const window = (uses: number, people: number) => ({ uses, people });

describe("skill usage panel", () => {
  it("shows uses per route and all-time totals, with no names", () => {
    const usage: SkillUsage = {
      packageId: "p",
      days: 30,
      recent: {
        ...window(9, 4),
        routes: [
          { source: "company-brain", uses: 5, people: 3 },
          { source: "mcp", uses: 3, people: 2 },
          { source: "web", uses: 1, people: 1 },
        ],
      },
      allTime: { ...window(20, 6), routes: [] },
    };

    render(<SkillUsagePanel usage={usage} />);

    expect(
      screen.getByText("Used 9 times by 4 people in the last 30 days")
    ).toBeTruthy();
    expect(screen.getByText("Loaded through Company Brain")).toBeTruthy();
    expect(
      screen.getByText("Loaded or installed through the MCP")
    ).toBeTruthy();
    expect(
      screen.getByText("Downloaded or installed from this site")
    ).toBeTruthy();
    expect(screen.getByText("All time: 20 uses by 6 people")).toBeTruthy();
  });

  it("says so when nobody has used the skill", () => {
    const none = { ...window(0, 0), routes: [] };
    render(
      <SkillUsagePanel
        usage={{ packageId: "p", days: 30, recent: none, allTime: none }}
      />
    );

    expect(screen.getByText("Not used in the last 30 days")).toBeTruthy();
    expect(screen.getByText("Nobody has used this skill yet.")).toBeTruthy();
  });
});
