export { DEFAULT_WORK_ORDER_TRANSITIONS, assertValidWorkOrderTransition } from "../index.js";

export interface WorkOrderTransitionEvent {
  id: string;
  from: string;
  to: string;
}
