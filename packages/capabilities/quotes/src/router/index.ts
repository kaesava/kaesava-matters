export { DEFAULT_QUOTE_TRANSITIONS, assertValidQuoteTransition } from "../index.js";

export interface QuoteTransitionEvent {
  id: string;
  from: string;
  to: string;
}
