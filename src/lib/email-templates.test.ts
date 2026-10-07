import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { EMAIL_TEMPLATE_TYPES, REQUIRED_VARIABLE, readEmailTemplates } from "../../scripts/email-templates.mjs";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const templates = readEmailTemplates(repoRoot);

const ENGLISH_DEFAULTS = [
  "Confirm your signup",
  "Reset Password",
  "Follow this link",
  "Magic Link",
  "You have been invited",
  "Confirm Change of Email",
  "Confirm reauthentication",
  "Enter the code",
];

describe("Polish auth email templates", () => {
  it("covers all six Supabase auth emails", () => {
    expect(templates.map((t) => t.type)).toEqual([...EMAIL_TEMPLATE_TYPES]);
  });

  describe.each(templates)("$type", ({ type, subject, html }) => {
    it("has a Polish subject", () => {
      expect(subject.trim()).not.toBe("");
      expect(subject).toMatch(/[ąćęłńóśźż]|Dozeli/i);
    });

    it('declares lang="pl"', () => {
      expect(html).toContain('lang="pl"');
    });

    it("contains its required Supabase variable", () => {
      expect(html).toContain(REQUIRED_VARIABLE[type]);
    });

    it("contains no default English wording", () => {
      const lower = html.toLowerCase();
      for (const phrase of ENGLISH_DEFAULTS) {
        expect(lower).not.toContain(phrase.toLowerCase());
      }
    });
  });
});
