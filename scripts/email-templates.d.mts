export const EMAIL_TEMPLATE_TYPES: readonly string[];
export const REQUIRED_VARIABLE: Record<string, string>;
export function readEmailTemplates(
  repoRoot: string,
): { type: string; subject: string; contentPath: string; html: string }[];
