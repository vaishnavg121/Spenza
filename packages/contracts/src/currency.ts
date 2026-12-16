export const SUPPORTED_GROUP_CURRENCIES = ["INR", "USD", "EUR", "GBP", "SGD", "AUD", "CAD"] as const;
export const DEFAULT_CURRENCY = "INR" satisfies (typeof SUPPORTED_GROUP_CURRENCIES)[number];
