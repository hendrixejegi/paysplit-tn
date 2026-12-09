import { z } from "zod";
import { password } from "./auth";

export const photoLimit = 4_000_000;
export const photoTypes = ["image/png", "image/jpeg", "image/webp"];
export const notificationChannels = ["push", "sms", "email"] as const;
export const notificationEvents = ["salaryReceived", "splitCompleted", "transferUpdates", "accountUpdates"] as const;
const preferences = z.object({
  salaryReceived: z.boolean().optional(), splitCompleted: z.boolean().optional(),
  transferUpdates: z.boolean().optional(), accountUpdates: z.boolean().optional(),
});
export const notificationSettings = z.object({
  push: preferences.optional(), sms: preferences.optional(), email: preferences.optional(),
});
export type NotificationSettings = z.infer<typeof notificationSettings>;
export const passwordChange = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword: password,
  confirmPassword: z.string(),
}).refine(value => value.newPassword === value.confirmPassword, {
  path: ["confirmPassword"], message: "Passwords must match.",
});
