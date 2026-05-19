import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const stepLogsTable = pgTable("step_logs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  step: text("step").notNull(),
  message: text("message").notNull(),
  level: text("level").notNull().default("info"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertStepLogSchema = createInsertSchema(stepLogsTable).omit({ id: true, createdAt: true });
export type InsertStepLog = z.infer<typeof insertStepLogSchema>;
export type StepLog = typeof stepLogsTable.$inferSelect;
