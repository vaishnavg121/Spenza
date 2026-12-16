"use client";

import { useState } from "react";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createExpenseApiFormSchema } from "@/lib/expense-schema";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus } from "lucide-react";
import { Amount } from "@/components/ui/ledger-art";
import { createExpenseApi, fetchExpensesApi } from "@/lib/api-expenses";
import {
  buildExpenseInput,
  calculateExactTotalMinor,
  calculatePercentageTotalBps,
  createInitialExpenseSplits,
  formatBasisPoints,
  previewExpenseSplit,
} from "@/lib/expense-input";
import { DEFAULT_CURRENCY } from "@spenza/contracts/currency";
import { formatMinorUnitCurrency, parseAmountToMinorUnit } from "@/lib/money";
import { useOffline } from "@/components/pwa/offline-banner";

type Member = {
  id: string;
  name: string;
  image: string | null;
};

interface AddExpenseDialogProps {
  groupId: string;
  members: Member[];
  currentUserId: string;
  currency?: string;
  defaultOpen?: boolean;
  onClose?: () => void;
}

export function AddExpenseDialog({ groupId, members, currentUserId, currency = DEFAULT_CURRENCY, defaultOpen = false, onClose }: AddExpenseDialogProps) {
  const isOffline = useOffline();
  const [open, setOpen] = useState(defaultOpen);
  const [multiplePayers, setMultiplePayers] = useState(false);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>({});
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const queryClient = useQueryClient();
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("");
  const { data: history } = useQuery({
    queryKey: ["expenses", groupId],
    queryFn: () => fetchExpensesApi(groupId),
    enabled: open,
  });
  const categories = new Map<string, string>();
  for (const entry of history?.data ?? []) {
    if (entry.categoryId && entry.categoryName) categories.set(entry.categoryId, entry.categoryName);
  }

  const form = useForm<
    z.input<typeof createExpenseApiFormSchema>,
    undefined,
    z.output<typeof createExpenseApiFormSchema>
  >({
    resolver: zodResolver(createExpenseApiFormSchema),
    defaultValues: {
      groupId,
      title: "",
      amount: "",
      payerId: currentUserId,
      splitType: "EQUAL",
      splits: createInitialExpenseSplits(members.map((member) => member.id), "EQUAL"),
    },
  });

  const { fields } = useFieldArray({
    control: form.control,
    name: "splits",
  });

  const { setValue } = form;
  const splitType = useWatch({ control: form.control, name: "splitType" });
  const payerId = useWatch({ control: form.control, name: "payerId" });
  const amount = useWatch({ control: form.control, name: "amount" }) ?? "";
  const splits = useWatch({ control: form.control, name: "splits" }) ?? [];

  const memberIds = members.map(({ id }) => id);
  const payers = multiplePayers ? members.flatMap(({ id }) => {
    const value = payerAmounts[id]?.trim();
    return value ? [{ userId: id, value }] : [];
  }) : undefined;

  function preview() {
    if (!amount.trim()) return null;
    try {
      const input = buildExpenseInput({ title: "", amount, payerId, payers, splitType, splits }, currency, memberIds);
      return { rows: previewExpenseSplit(input.totalMinor, input.split) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Check the expense and split amounts." };
    }
  }
  const allocationPreview = preview();

  const mutation = useMutation({
    mutationFn: async (values: z.output<typeof createExpenseApiFormSchema>) => {
      const payload = buildExpenseInput({ ...values, payers }, currency, memberIds);

      return createExpenseApi(values.groupId, {
        ...payload,
        ...(date && { date: new Date(`${date}T12:00:00.000Z`).toISOString() }),
        ...(category && { categoryId: category }),
      }, idempotencyKey);
    },
    onSuccess: () => {
      toast.success("Expense added successfully");
      queryClient.invalidateQueries({ queryKey: ["group-details", groupId] });
      queryClient.invalidateQueries({ queryKey: ["expenses", groupId] });
      queryClient.invalidateQueries({ queryKey: ["balances", groupId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-data"] });
      queryClient.invalidateQueries({ queryKey: ["activity"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      setOpen(false);
      onClose?.();
      form.reset({
          groupId,
          title: "",
          amount: "",
          payerId: currentUserId,
          splitType: "EQUAL",
          splits: createInitialExpenseSplits(members.map((member) => member.id), "EQUAL"),
      });
      setIdempotencyKey(crypto.randomUUID());
    },
    onError: (error) => {
      toast.error(error.message || "Failed to add expense");
    },
  });

  function onSubmit(values: z.output<typeof createExpenseApiFormSchema>) {
    mutation.mutate(values);
  }

  const getMemberDetails = (userId: string) => members.find((m) => m.id === userId);
  const exactTotalMinor = calculateExactTotalMinor(splits);
  const expenseTotalMinor = parseAmountToMinorUnit(amount, 2);
  const percentageTotalBps = calculatePercentageTotalBps(splits);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) onClose?.();
    if (nextOpen) {
      setDate("");
      setCategory("");
      setMultiplePayers(false);
      setPayerAmounts({});
      form.reset({
        groupId,
        title: "",
        amount: "",
        payerId: currentUserId,
        splitType: "EQUAL",
        splits: createInitialExpenseSplits(members.map((member) => member.id), "EQUAL"),
      });
      setIdempotencyKey(crypto.randomUUID());
    }
    setOpen(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="w-full sm:w-auto">
          <Plus className="size-4" aria-hidden="true" />
          Add Expense
        </Button>
      </DialogTrigger>
      <DialogContent className="composer max-h-dvh overflow-y-auto border border-border pb-[max(1.25rem,env(safe-area-inset-bottom))] max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none sm:max-h-[calc(100dvh-2rem)] sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>Add an Expense</DialogTitle>
          <DialogDescription>
            Choose who paid and check everyone’s share.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="composer-form">
            
            <div className="composer-intro">
               <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                     <FormItem>
                        <div className="flex items-center gap-2"><FormLabel>Amount</FormLabel><span className="text-xs font-bold text-muted-foreground">{currency}</span></div>
                        <FormControl>
                        <Input
                            type="text"
                            inputMode="decimal"
                            placeholder={formatMinorUnitCurrency("0", currency)}
                            className="amount-input min-h-13 bg-card text-xl font-extrabold tabular-nums"
                            {...field}
                        />
                        </FormControl>
                        <FormMessage />
                     </FormItem>
                  )}
               />
               <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                     <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Input className="min-h-13 bg-card text-base" placeholder="Dinner, groceries, taxi" {...field} />
                        </FormControl>
                        <FormMessage />
                     </FormItem>
                  )}
               />
            </div>

            <div className="composer-payer">
            <details>
              <summary className="flex min-h-11 items-center justify-between text-sm font-bold text-primary">
                {date || "Today"} · {categories.get(category) ?? "Uncategorized"} <span aria-hidden="true">⌄</span>
              </summary>
              <div className="grid gap-3 pb-3">
                <label className="grid gap-1 font-semibold">Expense date
                  <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
                </label>
                {categories.size > 0 && <label className="grid gap-1 font-semibold">Category
                  <select className="border px-3" value={category} onChange={(event) => setCategory(event.target.value)}>
                    <option value="">Uncategorized</option>
                    {Array.from(categories, ([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>}
              </div>
            </details>
            {!multiplePayers ? <FormField
              control={form.control}
              name="payerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Paid By</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    items={Object.fromEntries(
                      members.map((member) => [
                        member.id,
                        `${member.name}${member.id === currentUserId ? " (You)" : ""}`,
                      ]),
                    )}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <span className="flex flex-1 text-left">
                          {getMemberDetails(field.value)?.name ?? "Select who paid"}
                          {field.value === currentUserId ? " (You)" : ""}
                        </span>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {members.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name} {m.id === currentUserId ? "(You)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            /> : (
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">Paid by</legend>
                <p className="text-sm text-muted-foreground">Enter what each payer contributed. Leave the other amounts blank.</p>
                {members.map((member) => (
                  <label key={member.id} className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 text-sm">
                    <span className="truncate">{member.name}</span>
                    <Input aria-label={`${member.name} paid`} inputMode="decimal" placeholder={formatMinorUnitCurrency("0", currency)} value={payerAmounts[member.id] ?? ""} onChange={(event) => setPayerAmounts((amounts) => ({ ...amounts, [member.id]: event.target.value }))} />
                  </label>
                ))}
              </fieldset>
            )}
            {members.length > 1 ? (
              <Button type="button" variant="ghost" onClick={() => setMultiplePayers(!multiplePayers)} aria-expanded={multiplePayers}>
                {multiplePayers ? "Use one payer" : "More than one payer"}
              </Button>
            ) : null}

            </div>
            <div className="composer-split">
            <FormField
               control={form.control}
               name="splitType"
               render={({ field }) => (
                  <FormItem>
                     <FormLabel>Split Type</FormLabel>
                     <Tabs value={field.value} onValueChange={(value) => {
                       const method = (["EQUAL", "EXACT", "PERCENTAGE", "SHARES"] as const).find((option) => option === value);
                       if (!method || method === field.value) return;
                       const selected = createInitialExpenseSplits(splits.filter(({ isSelected }) => isSelected).map(({ userId }) => userId), method);
                       const byId = new Map(selected.map((member) => [member.userId, member]));
                       setValue("splits", createInitialExpenseSplits(memberIds, method).map((member) => byId.get(member.userId) ?? { ...member, isSelected: false }));
                       field.onChange(method);
                     }} className="w-full">
                        <TabsList aria-label="Split method" className="grid w-full grid-cols-4">
                           <TabsTrigger className="px-1 text-xs sm:px-2 sm:text-sm" value="EQUAL">Equal</TabsTrigger>
                           <TabsTrigger className="px-1 text-xs sm:px-2 sm:text-sm" value="EXACT">Exact</TabsTrigger>
                           <TabsTrigger className="px-1 text-xs sm:px-2 sm:text-sm" value="PERCENTAGE">%</TabsTrigger>
                           <TabsTrigger className="px-1 text-xs sm:px-2 sm:text-sm" value="SHARES">Shares</TabsTrigger>
                        </TabsList>
                     </Tabs>
                  </FormItem>
               )}
            />

            <div key={splitType} className="participant-list">
               <h4 className="text-sm font-extrabold">Participants</h4>
               {fields.map((field, index) => {
                  const member = getMemberDetails(field.userId);
                  if (!member) return null;
                  
                  return (
                     <div key={field.id} className="flex min-h-11 items-center justify-between gap-3">
                        <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center gap-2" aria-pressed={splits[index]?.isSelected} onClick={() => setValue(`splits.${index}.isSelected`, !splits[index]?.isSelected)}>
                           <Avatar className="h-8 w-8">
                              <AvatarImage src={member.image || ""} />
                              <AvatarFallback>{member.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                           </Avatar>
                           <span className="truncate text-sm font-medium">{member.name}</span>
                        </button>
                        
                        <div className="flex items-center gap-3">
                           <FormField
                              control={form.control}
                              name={`splits.${index}.isSelected`}
                              render={({ field: checkboxField }) => (
                                 <FormItem className="flex items-center space-x-2 space-y-0">
                                    <FormControl>
                                       <Checkbox
                                          checked={checkboxField.value}
                                          onCheckedChange={checkboxField.onChange}
                                          aria-label={`Include ${member.name} in the split`}
                                       />
                                    </FormControl>
                                 </FormItem>
                              )}
                           />

                           {splitType === "EXACT" && (
                              <FormField
                                 control={form.control}
                                 name={`splits.${index}.value`}
                                 render={({ field: inputField }) => (
                                    <FormItem>
                                       <FormControl>
                                          <div className="flex items-center">
                                             <span className="mr-2 text-sm text-muted-foreground">{currency}</span>
                                             <Input
                                                type="text"
                                                inputMode="decimal"
                                                className="h-10 w-24 text-right"
                                                disabled={!splits[index]?.isSelected}
                                                placeholder={formatMinorUnitCurrency("0", currency)}
                                                aria-label={`${member.name} exact amount`}
                                                {...inputField}
                                             />
                                          </div>
                                       </FormControl>
                                    </FormItem>
                                 )}
                              />
                           )}

                           {splitType === "PERCENTAGE" && (
                              <FormField
                                 control={form.control}
                                 name={`splits.${index}.value`}
                                 render={({ field: inputField }) => (
                                    <FormItem>
                                       <FormControl>
                                          <div className="flex items-center">
                                             <Input
                                                type="text"
                                                inputMode="decimal"
                                                className="h-10 w-20 text-right"
                                                disabled={!splits[index]?.isSelected}
                                                aria-label={`${member.name} percentage`}
                                                {...inputField}
                                             />
                                             <span className="ml-2 text-sm text-muted-foreground">%</span>
                                          </div>
                                       </FormControl>
                                    </FormItem>
                                 )}
                              />
                           )}

                           {splitType === "SHARES" && (
                              <FormField
                                 control={form.control}
                                 name={`splits.${index}.value`}
                                 render={({ field: inputField }) => (
                                    <FormItem>
                                       <FormControl>
                                          <div className="flex items-center">
                                             <Input
                                                type="text"
                                                inputMode="numeric"
                                                pattern="[1-9][0-9]*"
                                                className="h-10 w-20 text-right"
                                                disabled={!splits[index]?.isSelected}
                                                aria-label={`${member.name} shares`}
                                                {...inputField}
                                             />
                                             <span className="ml-2 text-xs text-muted-foreground">share(s)</span>
                                          </div>
                                       </FormControl>
                                    </FormItem>
                                 )}
                              />
                           )}
                        </div>
                     </div>
                  );
               })}

               {/* Helpers to show totals for Exact and Percentage */}
               {splitType === "EXACT" && (
                  <div className="flex flex-wrap justify-between gap-2 border-t pt-3 text-sm font-medium">
                     <span>Total Selected:</span>
                     <span className={exactTotalMinor !== null && exactTotalMinor === expenseTotalMinor ? "text-emerald-500" : "text-destructive"}>
                        {exactTotalMinor === null ? "Invalid" : formatMinorUnitCurrency(exactTotalMinor, currency)} / {expenseTotalMinor === null ? "Invalid" : formatMinorUnitCurrency(expenseTotalMinor, currency)}
                     </span>
                  </div>
               )}
               {splitType === "PERCENTAGE" && (
                  <div className="flex flex-wrap justify-between gap-2 border-t pt-3 text-sm font-medium">
                     <span>Total Selected:</span>
                     <span className={percentageTotalBps === 10_000 ? "text-emerald-500" : "text-destructive"}>
                        {percentageTotalBps === null ? "Invalid" : formatBasisPoints(percentageTotalBps)}% / 100.00%
                     </span>
                  </div>
               )}
            </div>

            </div>
            {allocationPreview ? <section className="rounded-xl border border-border bg-card p-3.5" aria-label="Allocation preview" aria-live="polite">
              <h4 className="mb-2 text-sm font-extrabold">Allocation preview</h4>
              {allocationPreview.error ? <p className="text-sm text-destructive">{allocationPreview.error}</p> : <ul className="space-y-1.5 text-sm">{allocationPreview.rows?.map(({ userId, amountMinor }) => <li key={userId} className="flex justify-between gap-3"><span className="break-all">{getMemberDetails(userId)?.name}</span><strong className="text-right tabular-nums"><Amount value={formatMinorUnitCurrency(amountMinor, currency)} /></strong></li>)}</ul>}
            </section> : null}

            <DialogFooter>
              <Button type="submit" className="w-full sm:w-auto" disabled={mutation.isPending || isOffline}>
                {mutation.isPending ? "Adding..." : "Add Expense"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
