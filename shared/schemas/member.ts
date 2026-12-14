import { z } from "zod";

import { nameSchema, versionSchema } from "./common";

export const memberInputSchema = z.object({
  name: nameSchema("名前", 50),
  isEditor: z.boolean(),
  isActive: z.boolean(),
});

export const memberUpdateSchema = memberInputSchema.extend({ version: versionSchema });

export type MemberInput = z.infer<typeof memberInputSchema>;
