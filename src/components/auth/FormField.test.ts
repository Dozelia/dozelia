import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";

const base = { id: "email", label: "E-mail", value: "", onChange: () => undefined, icon: null };

describe("FormField", () => {
  it("ties the error to its input", () => {
    const html = renderToStaticMarkup(createElement(FormField, { ...base, error: "Podaj adres e-mail." }));
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="email-error"');
    expect(html).toContain('id="email-error"');
    expect(html).toContain("Podaj adres e-mail.");
  });

  it("adds no error wiring without an error", () => {
    const html = renderToStaticMarkup(createElement(FormField, base));
    expect(html).not.toMatch(/\saria-invalid=/);
    expect(html).not.toMatch(/\saria-describedby=/);
    expect(html).not.toContain("email-error");
  });

  it("points aria-describedby at the hint only when a hint is shown", () => {
    const hint = createElement("p", { id: "hint-1" }, "Jeszcze 2 znaki");
    const shown = renderToStaticMarkup(createElement(FormField, { ...base, hint, hintId: "hint-1" }));
    expect(shown).toContain('aria-describedby="hint-1"');
    const hidden = renderToStaticMarkup(createElement(FormField, { ...base, hintId: "hint-1" }));
    expect(hidden).not.toMatch(/\saria-describedby=/);
  });

  it("renders disabled as read-only with aria-disabled", () => {
    const html = renderToStaticMarkup(createElement(FormField, { ...base, disabled: true }));
    expect(html).toContain("readOnly");
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/\sdisabled(=|\s|>)/);
  });
});

const submitProps = { pendingText: "Logowanie...", icon: null, children: "Zaloguj się" };

describe("SubmitButton", () => {
  it("shows the pending text on a disabled button when pending", () => {
    const html = renderToStaticMarkup(createElement(SubmitButton, { ...submitProps, pending: true }));
    expect(html).toMatch(/\sdisabled(=|\s|>)/);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Logowanie...");
    expect(html).not.toContain("Zaloguj się");
  });

  it("shows the label and stays enabled when not pending", () => {
    const html = renderToStaticMarkup(createElement(SubmitButton, { ...submitProps }));
    expect(html).toContain("Zaloguj się");
    expect(html).not.toMatch(/\sdisabled(=|\s|>)/);
  });
});
