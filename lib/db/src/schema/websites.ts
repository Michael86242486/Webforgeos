import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const websitesTable = pgTable("websites", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  projectId: integer("project_id"),
  prompt: text("prompt").notNull(),
  title: text("title").notNull(),
  html: text("html").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
