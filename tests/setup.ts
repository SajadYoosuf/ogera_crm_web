// Signing and verifying both happen in-process, so any secret works.
process.env.JWT_SECRET = "unit-test-secret";

// jsdom lacks the pointer-capture and scroll calls that Radix's dropdowns (SelectMenu, Select) make when they open.
if (typeof Element !== "undefined") {
  const proto = Element.prototype as Element & Record<string, unknown>;
  if (!proto.hasPointerCapture) proto.hasPointerCapture = () => false;
  if (!proto.releasePointerCapture) proto.releasePointerCapture = () => {};
  if (!proto.scrollIntoView) proto.scrollIntoView = () => {};
}

// Radix's Switch and Checkbox measure themselves; jsdom has no ResizeObserver.
if (typeof window !== "undefined" && !("ResizeObserver" in window)) {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
}
