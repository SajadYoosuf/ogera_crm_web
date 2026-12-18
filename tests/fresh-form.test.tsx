// @vitest-environment jsdom
import { Activity, useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FreshForm, { useMarkFormSaved } from "@/components/FreshForm";

const router = { bfcacheId: "one" };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

function Form() {
  const [text, setText] = useState("");
  const markSaved = useMarkFormSaved();
  return (
    <>
      <input aria-label="Name" value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={markSaved}>Save</button>
    </>
  );
}

// Activity "hidden" is what Cache Components does to a page you navigate away from.
const page = (visible: boolean) => (
  <Activity mode={visible ? "visible" : "hidden"}>
    <FreshForm><Form /></FreshForm>
  </Activity>
);
const name = () => screen.getByLabelText<HTMLInputElement>("Name");

describe("FreshForm", () => {
  afterEach(() => { cleanup(); router.bfcacheId = "one"; });

  it("keeps an unsaved draft when the page is left and shown again", () => {
    const view = render(page(true));
    fireEvent.change(name(), { target: { value: "Ravi" } });
    view.rerender(page(false));
    view.rerender(page(true));
    expect(name().value).toBe("Ravi");
  });

  it("starts blank after a saved form is left", () => {
    const view = render(page(true));
    fireEvent.change(name(), { target: { value: "Ravi" } });
    fireEvent.click(screen.getByText("Save"));
    view.rerender(page(false));
    view.rerender(page(true));
    expect(name().value).toBe("");
  });

  it("starts blank on a new visit", () => {
    const view = render(page(true));
    fireEvent.change(name(), { target: { value: "Ravi" } });
    router.bfcacheId = "two";
    view.rerender(page(true));
    expect(name().value).toBe("");
  });
});
