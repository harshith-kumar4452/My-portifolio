/** Maarg's temperature engine: urgency as one number, then as rupees per hour. Same terms and weights as its repository. */
export const POLICIES = [
  { id: "business", label: "Balanced", base: 20, time: 40, delay: 25, cascade: 15 },
  { id: "deadline", label: "Deadlines first", base: 10, time: 60, delay: 25, cascade: 5 },
  { id: "fairness", label: "Fairness", base: 5, time: 25, delay: 60, cascade: 10 },
  { id: "network", label: "Protect the network", base: 15, time: 25, delay: 15, cascade: 45 },
] as const;
export type Policy = (typeof POLICIES)[number]["id"];

export type Shipment = {
  policy: Policy;
  /** Hours left before the deadline. Negative once it is late. */
  hours: number;
  /** From 0 to 2. */
  priority: number;
  /** How many hand-offs further on are held up. */
  cascade: number;
  /** Rupees per hour agreed with the customer. */
  penalty: number;
};

const share = (value: number, full: number) => Math.min(1, Math.max(0, value / full));

export function priceOfDelay({ policy, hours, priority, cascade, penalty }: Shipment) {
  const w = POLICIES.find((p) => p.id === policy)!;
  const parts = {
    base: w.base * share(priority, 2),
    // Slow a day out, steep in the last hours.
    time: w.time * share(24 - hours, 24) ** 2,
    delay: w.delay * share(-hours, 12),
    cascade: w.cascade * share(cascade, 5),
  };
  const temperature = Math.min(100, parts.base + parts.time + parts.delay + parts.cascade);
  return {
    parts,
    temperature,
    zone: temperature >= 67 ? "Hot" as const : temperature >= 34 ? "Warming" as const : "Cold" as const,
    perHour: penalty * (1 + temperature / 50),
  };
}
