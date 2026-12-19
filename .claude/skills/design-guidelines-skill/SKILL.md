---
name: web-interface-design-guidelines
description: Web interface design and UX checklist based on Vercel's design guidelines summary. Use when building or reviewing UI for forms, buttons, layout, animation, accessibility, content, or visual design.
---

# Web Interface Design Guidelines (summary)

Based on the summary at vercel.com/design/guidelines. Written in plain words, with code examples added.

## Interactions
- Everything works with a keyboard.
- Focus outlines stay visible. Sticky headers must not cover focused elements (use scroll-margin-top).
- Tap targets are at least 24px on desktop and 44px on mobile.
- Mobile input text is 16px or larger, so iOS does not zoom.
- Never disable browser zoom or paste.
- Buttons show a spinner while working, and keep their label.
- Store page state (filters, tabs, page number) in the URL so links, refresh, and Back/Forward work.
- Update the UI right away for likely successes. Roll back or offer Undo if the action fails.
- Confirm destructive actions, or offer a way to undo them.
- Use real `<a>` links for navigation, so Ctrl/Cmd+click works.
- Any drag or swipe gesture also works with taps or the keyboard.

```css
button:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
.navbar-sticky-target { scroll-margin-top: 80px; }
```

## Animations
- Respect the user's reduced-motion setting.
- Prefer CSS, then the Web Animations API, then JavaScript libraries.
- Animate mainly `transform` and `opacity`.
- Animate only when it explains what happened or adds purpose.
- Users can interrupt animations.
- No autoplay. Long-running motion needs pause or stop controls.
- Never use `transition: all`. List the properties.

```css
.card { transition: transform 0.2s, opacity 0.2s; }
@media (prefers-reduced-motion: reduce) { .card { transition: none; } }
```

## Layout
- Align elements to a grid, baseline, or edge.
- Test on mobile, laptop, and ultra-wide screens.
- Account for notches and safe areas.
- Avoid unnecessary scrollbars.
- Use CSS for layout, not JavaScript measurement.

## Content
- Put helpful explanations inline. Use tooltips only as a last resort.
- Loading placeholders match the final content's size, to prevent layout shift.
- Page titles are accurate.
- Every screen offers a next step or a way to recover.
- Design empty, sparse, dense, and error states.

```jsx
{leads.length === 0 && (
  <div>
    <p>No leads yet. Add your first lead or import a CSV file.</p>
    <button onClick={openAddLead}>Add lead</button>
  </div>
)}
```

## Accessibility and text
- Use curly quotes, the ellipsis character, and tabular numbers in comparisons.
- Don't rely on color alone. Label icons and status indicators with text.
- Format dates, numbers, and currency for the user's locale (Intl).
- Choose language from the user's language setting, not their location.
- Use native HTML elements before adding ARIA attributes.
- Include a "skip to content" link and a logical heading order (one h1, then h2, h3).

```js
new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(150000);
```

## Forms
- Let Enter submit single-field forms. In textareas, Ctrl/Cmd+Enter submits.
- Every control has a label.
- Keep the submit button enabled. While submitting, disable it and show a spinner.
- Allow any typing. Show validation feedback instead of blocking keys.
- Show errors next to their fields. Focus the first error on submit.
- Set `autocomplete`, `type`, and `inputmode` correctly.
- Warn before leaving a form with unsaved changes.
- Allow pasting one-time codes.

```jsx
<input type="tel" inputMode="tel" autoComplete="tel" />
```

## Performance
- API writes finish in under 500ms. Use instant UI updates when they don't.
- Virtualize long lists.
- Lazy-load images below the fold, and set their width and height.
- Preload critical fonts. Load only the character sets you need.
- Move heavy work off the main thread (Web Workers) when needed.
- Use looping video instead of GIFs.

## Visual design
- Use at least two shadow layers for depth.
- Combine borders and shadows for crisp edges.
- Keep nested corner radii concentric (inner radius = outer radius minus padding).
- Use color palettes that work for color-blind users.
- Check contrast. Make hover, active, and focus states stronger than the resting state.
- Match the browser theme color to the page background.

## Wording (product UI)
- Use active voice and second person ("Save your changes").
- Use Title Case for headings and buttons in product UI. Use sentence case on marketing pages.
- Be concise. Use numerals for counts.
- Error messages explain how to fix the problem.
- Use specific labels: "Save API Key," not "Continue."
