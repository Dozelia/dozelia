# Dozelia design system conventions

Dozelia is a Polish-language GLP-1 therapy companion (dose journal and meal plans), used mostly on a phone. All UI copy is Polish; keep any existing Polish wording exactly. Components are shadcn/ui "new-york" on Tailwind 4, exposed as `window.Dozelia.*`.

## Setup

No provider is needed. Dark mode is a `dark` class on any ancestor element (`<div class="dark">`): the `.dark` token set then applies to that subtree. Light is the default. The app follows the operating-system preference by putting `dark` on `<html>`.

## Styling idiom: colour tokens, never palette classes

Every colour is a token defined in `styles.css`. Use these Tailwind classes and nothing else for colour:

- Surfaces and text: `bg-background text-foreground`, `bg-card text-card-foreground`, `bg-muted text-muted-foreground`, `bg-secondary text-secondary-foreground`, `bg-accent text-accent-foreground`
- Brand and actions: `bg-primary text-primary-foreground`, `text-primary`
- Lines and focus: `border-border`, `border-input`, `ring-ring`
- Status: `warning` is only ever a solid fill with its foreground (`bg-warning text-warning-foreground`), always with an icon and a text label; never use it as a text colour or a tint. `destructive`, `success` and `info` are used as border, icon or text on the card surface (`bg-card border-info`, `text-info` icon), and their `-foreground` token sits on their solid fill.

Do not use palette classes (`bg-purple-500`, `text-slate-300`), `white`, `black` or hex values. If a design needs a colour role that has no token, add a token with its matching `-foreground` instead of a literal. Status colours must always come with an icon and a text label. Radius comes from the scale `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl` and `rounded-pill`. The font is `font-sans` (Source Sans 3).

The stylesheet is a compiled Tailwind build, so only utility classes the app already uses exist. Prefer the components and the token variables (`var(--primary)`) over inventing new utilities.

## Components

`Button` (variants default, destructive, outline, secondary, ghost, link; sizes default, sm, lg, icon, touch), `Card` with `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`, `Alert` (variants default, destructive, warning, success, info; it draws its own icon) with `AlertTitle` and `AlertDescription`, `Checkbox`, `Input`. Put all `Alert` text inside `AlertDescription`. Native radios and form controls stay native, styled with tokens. Medical notices and disclaimers are never decorative and are always visible.

## Where the truth lives

Read `styles.css` and `_ds_bundle.css` for the tokens, and `components/<group>/<Name>/<Name>.d.ts` and `.prompt.md` for each component's API.

## Minimal build snippet

```jsx
<div className="dark bg-background text-foreground p-4">
  <Card>
    <CardHeader>
      <CardTitle>Dawka</CardTitle>
    </CardHeader>
    <CardContent className="flex flex-col gap-4">
      <Alert variant="info">
        <AlertDescription>Plan ma charakter informacyjny.</AlertDescription>
      </Alert>
      <Button type="submit">Zapisz</Button>
    </CardContent>
  </Card>
</div>
```
