/**
 * Mongo filter matching an email in any letter case. New accounts store emails in
 * lower case, but older accounts may have mixed case ("Jane.Doe@Mail.com").
 * The whole address is escaped and anchored, so it can only match that exact email.
 */
export function emailFilter(email: string) {
  const escaped = email.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return { email: { $regex: `^${escaped}$`, $options: "i" } };
}
