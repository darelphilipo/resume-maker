import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createEmptyResume } from "@/lib/schema/defaults";
import type { ResumeDocument } from "@/lib/schema/resume.schema";
import {
  resetResumeStore,
  useResumeStore,
} from "@/lib/store/useResumeStore";

import { EditorWorkspace } from "./EditorWorkspace";

const layoutState = vi.hoisted(() => ({
  current: {
    pages: [["header"]] as string[][],
    overflowPx: 0,
    isMeasuring: false,
    contentWidthPx: 700,
    contentHeightPx: 1000,
    gapPx: 12,
    fitScale: 0.9 as number | null,
    fitBlockedReason: null,
    autoResetFit: false,
    measureLayer: null,
  },
}));

const searchParamsState = vi.hoisted(() => ({ id: "resume-1" as string | null }));

const storeFunctions = vi.hoisted(() => ({
  undo: vi.fn(),
  redo: vi.fn(),
  canUndo: vi.fn(() => true),
  canRedo: vi.fn(() => false),
  startAutosave: vi.fn(),
  stopAutosave: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams(
      searchParamsState.id ? { id: searchParamsState.id } : undefined,
    ),
}));

vi.mock("@/lib/pagination/usePageLayout", () => ({
  usePageLayout: () => layoutState.current,
}));

vi.mock("@/components/preview/LiveCanvasViewport", () => ({
  LiveCanvasViewport: ({ doc }: { doc: ResumeDocument }) => (
    <div data-testid="preview-canvas">{doc.basics.name}</div>
  ),
}));

vi.mock("@/lib/store/useResumeStore", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/store/useResumeStore")>();

  return {
    ...actual,
    undo: storeFunctions.undo,
    redo: storeFunctions.redo,
    canUndo: storeFunctions.canUndo,
    canRedo: storeFunctions.canRedo,
    startAutosave: storeFunctions.startAutosave,
    stopAutosave: storeFunctions.stopAutosave,
  };
});

const loadResumeMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  searchParamsState.id = "resume-1";
  resetResumeStore();
  loadResumeMock.mockReset().mockResolvedValue(true);
  useResumeStore.setState({ loadResume: loadResumeMock });
  layoutState.current = {
    pages: [["header"]],
    overflowPx: 40,
    isMeasuring: false,
    contentWidthPx: 700,
    contentHeightPx: 1000,
    gapPx: 12,
    fitScale: 0.9,
    fitBlockedReason: null,
    autoResetFit: false,
    measureLayer: null,
  };
});

async function renderReadyWorkspace() {
  const view = render(<EditorWorkspace />);
  await screen.findByRole("heading", { name: "Untitled resume" });
  return view;
}

/** Re-renders the editor with the re-measured layout, without editing the doc. */
function publishLayout(patch: Partial<(typeof layoutState)["current"]>): void {
  layoutState.current = { ...layoutState.current, ...patch };
  act(() => {
    // `lastSavedAt` is selected by the editor, so this forces a render while
    // leaving the document (and therefore the content key) untouched.
    useResumeStore.setState({ lastSavedAt: 123 });
  });
}

function fitScale(): number {
  return useResumeStore.getState().doc.metadata.page.fitScale;
}

describe("EditorWorkspace fit auto-reset", () => {
  it("keeps a Fit 1p click when the fitted page re-measures as a reset candidate", async () => {
    await renderReadyWorkspace();

    fireEvent.click(screen.getByRole("button", { name: "Fit to 1 page" }));

    await waitFor(() => {
      expect(fitScale()).toBe(0.9);
    });

    // The fitted stack now measures short enough that the old guard reset it.
    publishLayout({ overflowPx: 0, autoResetFit: true });

    expect(fitScale()).toBe(0.9);
    expect(
      screen.queryByRole("button", { name: "Fit to 1 page" }),
    ).not.toBeInTheDocument();
  });

  it("does not undo a fit applied after an earlier content edit", async () => {
    await renderReadyWorkspace();

    act(() => {
      useResumeStore.getState().patchDoc({ basics: { name: "Ada Lovelace" } });
    });

    fireEvent.click(screen.getByRole("button", { name: "Fit to 1 page" }));

    await waitFor(() => {
      expect(fitScale()).toBe(0.9);
    });

    publishLayout({ overflowPx: 0, autoResetFit: true });

    expect(fitScale()).toBe(0.9);
  });

  it("releases the fit after a real content edit", async () => {
    await renderReadyWorkspace();

    fireEvent.click(screen.getByRole("button", { name: "Fit to 1 page" }));

    await waitFor(() => {
      expect(fitScale()).toBe(0.9);
    });

    publishLayout({ overflowPx: 0, autoResetFit: true });
    expect(fitScale()).toBe(0.9);

    act(() => {
      useResumeStore.getState().patchDoc({ basics: { name: "Ada Lovelace" } });
    });

    await waitFor(() => {
      expect(fitScale()).toBe(1);
    });
  });

  it("keeps a saved fit until the user edits content", async () => {
    const doc = createEmptyResume();
    doc.metadata.page.fitScale = 0.85;
    useResumeStore.setState({ doc });
    layoutState.current = {
      ...layoutState.current,
      overflowPx: 0,
      autoResetFit: true,
    };

    await renderReadyWorkspace();

    expect(fitScale()).toBe(0.85);
  });
});
