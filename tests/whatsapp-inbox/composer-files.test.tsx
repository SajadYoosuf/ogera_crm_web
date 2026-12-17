// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Composer from "@/features/whatsapp-inbox/Composer";
import { checkFile } from "@/features/whatsapp-inbox/api";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "t" }) }));
vi.mock("@/features/whatsapp-inbox/api", async (orig) => ({
  ...(await orig<typeof import("@/features/whatsapp-inbox/api")>()),
  listQuickReplies: vi.fn().mockResolvedValue({ items: [] }),
}));

const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type });

describe("checkFile", () => {
  it("accepts a photo and a pdf", () => {
    expect(checkFile(file("a.jpg", "image/jpeg"))).toBeNull();
    expect(checkFile(file("a.pdf", "application/pdf"))).toBeNull();
  });
  it("refuses an unknown type and a too big photo", () => {
    expect(checkFile(file("a.exe", "application/x-msdownload"))).toMatch(/cannot be sent/);
    expect(checkFile(file("big.jpg", "image/jpeg", 5 * 1024 * 1024 + 1))).toMatch(/5 MB/);
  });
});

describe("Composer attach", () => {
  const onSendFile = vi.fn();
  beforeEach(() => {
    onSendFile.mockReset().mockResolvedValue(true);
    URL.createObjectURL = vi.fn(() => "blob:p");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(cleanup);

  const setup = () => render(<Composer windowOpen sending={false} error="" onSend={async () => true} onSendFile={onSendFile} onTemplate={() => {}} />);

  it("sends the chosen file with its caption", async () => {
    setup();
    const pdf = file("price-list.pdf", "application/pdf");
    fireEvent.change(screen.getByLabelText("Choose a file"), { target: { files: [pdf] } });
    fireEvent.change(await screen.findByLabelText(/Caption/), { target: { value: "Our prices" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(onSendFile).toHaveBeenCalledWith(pdf, "Our prices"));
  });

  it("explains a refused file and does not open the dialog", () => {
    setup();
    fireEvent.change(screen.getByLabelText("Choose a file"), { target: { files: [file("run.exe", "application/x-msdownload")] } });
    expect(screen.getByRole("alert").textContent).toMatch(/cannot be sent/);
    expect(onSendFile).not.toHaveBeenCalled();
  });
});
