import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FullscreenButton } from "@/components/FullscreenButton";
import { TooltipProvider } from "@/components/ui/tooltip";

const error = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { error } }));

function mount() {
  return render(<TooltipProvider><FullscreenButton /></TooltipProvider>);
}

describe("application fullscreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperties(document, {
      fullscreenEnabled: { configurable: true, get: () => true },
      fullscreenElement: { configurable: true, get: () => null },
      exitFullscreen: { configurable: true, writable: true, value: async () => {} },
    });
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true, writable: true, value: async () => {},
    });
    vi.spyOn(document, "fullscreenEnabled", "get").mockReturnValue(true);
    vi.spyOn(document, "fullscreenElement", "get").mockReturnValue(null);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("enters fullscreen only on request and targets the entire document", async () => {
    const request = vi.spyOn(document.documentElement, "requestFullscreen").mockResolvedValue();
    mount();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(request.mock.instances[0]).toBe(document.documentElement);
  });

  it("restores the browser view when fullscreen is active", async () => {
    vi.spyOn(document, "fullscreenElement", "get").mockReturnValue(document.documentElement);
    const exit = vi.spyOn(document, "exitFullscreen").mockResolvedValue();
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Restore window" }));
    await waitFor(() => expect(exit).toHaveBeenCalledTimes(1));
  });

  it("tracks browser-driven exits", () => {
    const element = vi.spyOn(document, "fullscreenElement", "get").mockReturnValue(document.documentElement);
    mount();
    element.mockReturnValue(null);
    fireEvent(document, new Event("fullscreenchange"));
    expect(screen.getByRole("button", { name: "Enter fullscreen" })).toHaveAttribute("aria-pressed", "false");
  });

  it("does not offer fullscreen when the browser disallows it", () => {
    vi.spyOn(document, "fullscreenEnabled", "get").mockReturnValue(false);
    mount();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("recovers from a rejected request", async () => {
    vi.spyOn(document.documentElement, "requestFullscreen").mockRejectedValue(new Error("Denied"));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" }));
    await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Enter fullscreen" })).toBeEnabled();
  });
});