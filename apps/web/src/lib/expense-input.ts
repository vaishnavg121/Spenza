import type { CreateExpenseInput, ExpenseSplitInput } from "@spenza/contracts";
import { parseAmountToMinorUnit } from "./money";

export type ExpenseDraftSplit = {
  userId: string;
  value: string;
  isSelected: boolean;
};

export type ExpenseDraft = {
  title: string;
  amount: string;
  payerId: string;
  payers?: { userId: string; value: string }[];
  splitType: "EQUAL" | "EXACT" | "PERCENTAGE" | "SHARES";
  splits: ExpenseDraftSplit[];
};

export function formatBasisPoints(basisPoints: number): string {
  const whole = Math.floor(basisPoints / 100);
  const fraction = (basisPoints % 100).toString().padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function createInitialExpenseSplits(
  memberIds: readonly string[],
  splitType: ExpenseDraft["splitType"],
): ExpenseDraftSplit[] {
  if (splitType === "PERCENTAGE" && memberIds.length > 0) {
    const baseBasisPoints = Math.floor(10_000 / memberIds.length);
    const remainder = 10_000 - baseBasisPoints * memberIds.length;
    return memberIds.map((userId, index) => ({
      userId,
      value: formatBasisPoints(baseBasisPoints + (index === 0 ? remainder : 0)),
      isSelected: true,
    }));
  }

  return memberIds.map((userId) => ({
    userId,
    value: splitType === "SHARES" ? "1" : "0",
    isSelected: true,
  }));
}

function parsePercentageToBasisPoints(value: string): number | null {
  const normalized = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;

  const [whole, fraction = ""] = normalized.split(".");
  const basisPoints = BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
  if (basisPoints > BigInt(10_000)) return null;
  return Number(basisPoints);
}

function parseShares(value: string): number | null {
  const normalized = value.trim();
  if (!/^[1-9]\d*$/.test(normalized)) return null;
  const shares = BigInt(normalized);
  if (shares > BigInt(1_000_000)) return null;
  return Number(shares);
}

function selectedSplits(splits: ExpenseDraftSplit[]): ExpenseDraftSplit[] {
  return splits.filter((split) => split.isSelected);
}

export function calculateExactTotalMinor(splits: ExpenseDraftSplit[]): string | null {
  let total = BigInt(0);
  for (const split of selectedSplits(splits)) {
    const amountMinor = parseAmountToMinorUnit(split.value, 2);
    if (amountMinor === null) return null;
    total += BigInt(amountMinor);
  }
  return total.toString();
}

export function calculatePercentageTotalBps(splits: ExpenseDraftSplit[]): number | null {
  let total = 0;
  for (const split of selectedSplits(splits)) {
    const percentageBps = parsePercentageToBasisPoints(split.value);
    if (percentageBps === null) return null;
    total += percentageBps;
  }
  return total;
}

export function previewExpenseSplit(totalMinor: string, split: ExpenseSplitInput) {
  if (split.type === "EXACT") return split.participants.map(({ userId, amountMinor }) => ({ userId, amountMinor }));
  const total = BigInt(totalMinor);
  const weighted = split.type === "PERCENTAGE"
    ? split.participants.map(({ userId, percentageBps }) => ({ userId, weight: BigInt(percentageBps) }))
    : split.type === "SHARES"
      ? split.participants.map(({ userId, shares }) => ({ userId, weight: BigInt(shares) }))
      : split.participants.map(({ userId }) => ({ userId, weight: BigInt(1) }));
  const denominator = weighted.reduce((sum, { weight }) => sum + weight, BigInt(0));
  const rows = weighted.map(({ userId, weight }, index) => ({ userId, index, amount: total * weight / denominator, remainder: total * weight % denominator }));
  const remainder = total - rows.reduce((sum, row) => sum + row.amount, BigInt(0));
  const ranked = [...rows].sort((left, right) => left.remainder === right.remainder ? left.index - right.index : left.remainder > right.remainder ? -1 : 1);
  for (const row of ranked.slice(0, Number(remainder))) row.amount += BigInt(1);
  return rows.map(({ userId, amount }) => ({ userId, amountMinor: amount.toString() }));
}

export function buildExpenseInput(
  draft: ExpenseDraft,
  currency: string,
  groupMemberIds: readonly string[],
): CreateExpenseInput {
  const totalMinor = parseAmountToMinorUnit(draft.amount, 2);
  if (totalMinor === null || totalMinor === "0") {
    throw new Error("Enter a valid expense amount with no more than two decimal places");
  }

  const memberIds = new Set(groupMemberIds);
  const payers = buildExpensePayers(draft.payers ?? [{ userId: draft.payerId, value: draft.amount }], totalMinor, memberIds);
  return {
    title: draft.title.trim(),
    totalMinor,
    currency,
    payers,
    split: buildExpenseSplit(draft.splitType, draft.splits, totalMinor, memberIds),
  };
}

export function buildExpensePayers(
  entries: NonNullable<ExpenseDraft["payers"]>,
  totalMinor: string,
  memberIds: ReadonlySet<string>,
): CreateExpenseInput["payers"] {
  const payers = entries.map(({ userId, value }) => {
    const amountMinor = parseAmountToMinorUnit(value);
    if (!amountMinor || amountMinor === "0") throw new Error("Enter a positive amount for each payer");
    return { userId, amountMinor };
  });

  if (payers.some(({ userId }) => !memberIds.has(userId))) {
    throw new Error("The payer must be a current group member");
  }
  if (new Set(payers.map(({ userId }) => userId)).size !== payers.length) {
    throw new Error("Each payer can only be selected once");
  }
  const paidMinor = payers.reduce((sum, payer) => sum + BigInt(payer.amountMinor), BigInt(0));
  if (paidMinor !== BigInt(totalMinor)) throw new Error("Payer amounts must add up to the expense total");
  return payers;
}

export function buildExpenseSplit(
  splitType: ExpenseDraft["splitType"],
  splits: ExpenseDraftSplit[],
  totalMinor: string,
  memberIds: ReadonlySet<string>,
): ExpenseSplitInput {
  const participants = selectedSplits(splits);
  if (participants.length === 0) {
    throw new Error("Select at least one participant");
  }
  if (new Set(participants.map((participant) => participant.userId)).size !== participants.length) {
    throw new Error("Each participant can only be selected once");
  }
  if (participants.some((participant) => !memberIds.has(participant.userId))) {
    throw new Error("Every participant must be a current group member");
  }

  switch (splitType) {
    case "EQUAL":
      return {
        type: "EQUAL",
        participants: participants.map((participant) => ({ userId: participant.userId })),
      };
    case "EXACT": {
      const exactParticipants = participants.map((participant) => {
        const amountMinor = parseAmountToMinorUnit(participant.value, 2);
        if (amountMinor === null) {
          throw new Error("Enter valid exact amounts with no more than two decimal places");
        }
        return { userId: participant.userId, amountMinor };
      });
      const exactTotal = exactParticipants.reduce(
        (sum, participant) => sum + BigInt(participant.amountMinor),
        BigInt(0),
      );
      if (exactTotal !== BigInt(totalMinor)) {
        throw new Error("Exact amounts must add up to the expense total");
      }
      return { type: "EXACT", participants: exactParticipants };
    }
    case "PERCENTAGE": {
      const percentageParticipants = participants.map((participant) => {
        const percentageBps = parsePercentageToBasisPoints(participant.value);
        if (percentageBps === null) {
          throw new Error("Enter percentages between 0 and 100 with no more than two decimal places");
        }
        return { userId: participant.userId, percentageBps };
      });
      const percentageTotal = percentageParticipants.reduce(
        (sum, participant) => sum + participant.percentageBps,
        0,
      );
      if (percentageTotal !== 10_000) {
        throw new Error("Percentages must add up to exactly 100%");
      }
      return { type: "PERCENTAGE", participants: percentageParticipants };
    }
    case "SHARES": {
      const shareParticipants = participants.map((participant) => {
        const shares = parseShares(participant.value);
        if (shares === null) {
          throw new Error("Shares must be positive whole numbers");
        }
        return { userId: participant.userId, shares };
      });
      return { type: "SHARES", participants: shareParticipants };
    }
  }
}
