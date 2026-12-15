import { describe, expect, it } from "vitest";
import {
  buildExpenseInput,
  createInitialExpenseSplits,
  previewExpenseSplit,
  type ExpenseDraft,
} from "./expense-input";

const memberIds = ["user_a", "user_b"] as const;

it("previews exact minor units and follows the API remainder order", () => {
  const equal = buildExpenseInput(draft({ amount: "1.01" }), "USD", memberIds);
  expect(previewExpenseSplit(equal.totalMinor, equal.split)).toEqual([
    { userId: "user_a", amountMinor: "51" }, { userId: "user_b", amountMinor: "50" },
  ]);
  expect(previewExpenseSplit("9007199254740993", { type: "PERCENTAGE", participants: [
    { userId: "user_a", percentageBps: 5000 }, { userId: "user_b", percentageBps: 5000 },
  ] }).map(({ amountMinor }) => amountMinor)).toEqual(["4503599627370497", "4503599627370496"]);
  expect(previewExpenseSplit("100", { type: "SHARES", participants: [
    { userId: "user_a", shares: 1 }, { userId: "user_b", shares: 2 },
  ] }).map(({ amountMinor }) => amountMinor)).toEqual(["33", "67"]);
  expect(previewExpenseSplit("100", { type: "EXACT", participants: [
    { userId: "user_a", amountMinor: "30" }, { userId: "user_b", amountMinor: "70" },
  ] }).map(({ amountMinor }) => amountMinor)).toEqual(["30", "70"]);
});

function draft(overrides: Partial<ExpenseDraft> = {}): ExpenseDraft {
  return {
    title: "Dinner",
    amount: "100.00",
    payerId: "user_a",
    splitType: "EQUAL",
    splits: [
      { userId: "user_a", value: "0", isSelected: true },
      { userId: "user_b", value: "0", isSelected: true },
    ],
    ...overrides,
  };
}

describe("expense dialog input construction", () => {
  it("initializes every current group member for the dialog", () => {
    expect(createInitialExpenseSplits(memberIds, "EQUAL").map((split) => split.userId))
      .toEqual(["user_a", "user_b"]);
  });

  it("uses an internal group member ID when the payer changes", () => {
    const input = buildExpenseInput(draft({ payerId: "user_b" }), "INR", memberIds);

    expect(input.currency).toBe("INR");
    expect(input.payers).toEqual([{ userId: "user_b", amountMinor: "10000" }]);
  });

  it("conserves the total when two members paid", () => {
    const payers = [{ userId: "user_a", value: "70.01" }, { userId: "user_b", value: "29.99" }];
    expect(buildExpenseInput(draft({ payers }), "INR", memberIds).payers).toEqual([
      { userId: "user_a", amountMinor: "7001" },
      { userId: "user_b", amountMinor: "2999" },
    ]);
    expect(() => buildExpenseInput(draft({ payers: [payers[0]] }), "INR", memberIds)).toThrow("add up to the expense total");
  });

  it("collects an equal split across both selected members", () => {
    const input = buildExpenseInput(draft(), "INR", memberIds);

    expect(input.split).toEqual({
      type: "EQUAL",
      participants: [{ userId: "user_a" }, { userId: "user_b" }],
    });
  });

  it("excludes a deselected member from an equal split", () => {
    const input = buildExpenseInput(draft({
      splits: [
        { userId: "user_a", value: "0", isSelected: true },
        { userId: "user_b", value: "0", isSelected: false },
      ],
    }), "INR", memberIds);

    expect(input.split).toEqual({ type: "EQUAL", participants: [{ userId: "user_a" }] });
  });

  it("rejects an empty participant selection", () => {
    expect(() => buildExpenseInput(draft({
      splits: [
        { userId: "user_a", value: "0", isSelected: false },
        { userId: "user_b", value: "0", isSelected: false },
      ],
    }), "INR", memberIds)).toThrow("Select at least one participant");
  });

  it("validates exact amounts using integer minor units", () => {
    const valid = buildExpenseInput(draft({
      splitType: "EXACT",
      splits: [
        { userId: "user_a", value: "50.00", isSelected: true },
        { userId: "user_b", value: "50.00", isSelected: true },
      ],
    }), "INR", memberIds);

    expect(valid.split).toEqual({
      type: "EXACT",
      participants: [
        { userId: "user_a", amountMinor: "5000" },
        { userId: "user_b", amountMinor: "5000" },
      ],
    });
    expect(() => buildExpenseInput(draft({
      splitType: "EXACT",
      splits: [
        { userId: "user_a", value: "49.99", isSelected: true },
        { userId: "user_b", value: "50.00", isSelected: true },
      ],
    }), "INR", memberIds)).toThrow("Exact amounts must add up");
  });

  it("requires percentage inputs to total exactly 10000 basis points", () => {
    const valid = buildExpenseInput(draft({
      splitType: "PERCENTAGE",
      splits: [
        { userId: "user_a", value: "33.33", isSelected: true },
        { userId: "user_b", value: "66.67", isSelected: true },
      ],
    }), "INR", memberIds);

    expect(valid.split).toEqual({
      type: "PERCENTAGE",
      participants: [
        { userId: "user_a", percentageBps: 3333 },
        { userId: "user_b", percentageBps: 6667 },
      ],
    });
    expect(() => buildExpenseInput(draft({
      splitType: "PERCENTAGE",
      splits: [
        { userId: "user_a", value: "50", isSelected: true },
        { userId: "user_b", value: "49.99", isSelected: true },
      ],
    }), "INR", memberIds)).toThrow("Percentages must add up");
  });

  it("accepts only positive whole-number share weights", () => {
    const valid = buildExpenseInput(draft({
      splitType: "SHARES",
      splits: [
        { userId: "user_a", value: "3", isSelected: true },
        { userId: "user_b", value: "2", isSelected: true },
      ],
    }), "INR", memberIds);

    expect(valid.split).toEqual({
      type: "SHARES",
      participants: [
        { userId: "user_a", shares: 3 },
        { userId: "user_b", shares: 2 },
      ],
    });
    expect(() => buildExpenseInput(draft({
      splitType: "SHARES",
      splits: [{ userId: "user_a", value: "1.5", isSelected: true }],
    }), "INR", memberIds)).toThrow("Shares must be positive whole numbers");
  });

  it("rejects non-member payers and participants before calling the API", () => {
    expect(() => buildExpenseInput(draft({ payerId: "outsider" }), "INR", memberIds))
      .toThrow("payer must be a current group member");
    expect(() => buildExpenseInput(draft({
      splits: [{ userId: "outsider", value: "0", isSelected: true }],
    }), "INR", memberIds)).toThrow("participant must be a current group member");
  });
});
