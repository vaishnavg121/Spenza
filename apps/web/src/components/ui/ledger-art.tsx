import { Bike, Coffee, House, Music, Plane, ReceiptText, ShoppingBag, TrainFront, Utensils } from "lucide-react";

const symbols = [
  { pattern: /rent|house|flat|home|apartment/i, icon: House, tone: "iris" },
  { pattern: /coffee|café|cafe|tea\b/i, icon: Coffee, tone: "butter" },
  { pattern: /dinner|food|brunch|lunch|restaurant|pizza/i, icon: Utensils, tone: "melon" },
  { pattern: /train|taxi|transport|cab\b/i, icon: TrainFront, tone: "seafoam" },
  { pattern: /travel|weekend|holiday|flight|trip/i, icon: Plane, tone: "seafoam" },
  { pattern: /market|shop|grocer/i, icon: ShoppingBag, tone: "butter" },
  { pattern: /concert|party|music/i, icon: Music, tone: "iris" },
  { pattern: /sport|cycle|bike/i, icon: Bike, tone: "seafoam" },
];

export function LedgerArt({ name, group = false }: { name: string; group?: boolean }) {
  const match = symbols.find(({ pattern }) => pattern.test(name));
  const Icon = match?.icon ?? ReceiptText;
  const tone = match?.tone ?? ["iris", "seafoam", "butter", "melon"][name.length % 4];
  return (
    <span aria-hidden="true" className="ledger-art" style={{ background: `var(--${tone})` }}>
      {group && !match ? name.slice(0, 2).toUpperCase() : <Icon size="52%" strokeWidth={1.85} />}
    </span>
  );
}

export function Amount({ value }: { value: string }) {
  return <span className="amount-roll" key={value}>{value}</span>;
}
