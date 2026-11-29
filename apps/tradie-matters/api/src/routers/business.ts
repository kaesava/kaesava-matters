import type { AnyProcedure } from "@trpc/server";
import {
  createBusinessRouter,
  type BusinessProcedureBuilder,
} from "@tradie-matters/capability-operations/router";
import { writableTenantProcedure } from "../trpc/trpc.js";

export const businessRouter = createBusinessRouter<AnyProcedure>({
  tenantProcedure: writableTenantProcedure as unknown as BusinessProcedureBuilder<AnyProcedure>,
});
