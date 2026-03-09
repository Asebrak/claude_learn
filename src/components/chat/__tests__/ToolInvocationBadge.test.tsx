import { render, screen } from "@testing-library/react";
import { describe, test, expect } from "vitest";
import { ToolInvocationBadge, getToolLabel } from "../ToolInvocationBadge";

// --- getToolLabel unit tests ---

describe("getToolLabel", () => {
  describe("str_replace_editor", () => {
    test("create command", () => {
      expect(getToolLabel("str_replace_editor", { command: "create", path: "/src/components/Button.tsx" }))
        .toBe("Creating Button.tsx");
    });

    test("str_replace command", () => {
      expect(getToolLabel("str_replace_editor", { command: "str_replace", path: "/src/components/Card.tsx" }))
        .toBe("Editing Card.tsx");
    });

    test("insert command", () => {
      expect(getToolLabel("str_replace_editor", { command: "insert", path: "/src/utils/helpers.ts" }))
        .toBe("Editing helpers.ts");
    });

    test("view command", () => {
      expect(getToolLabel("str_replace_editor", { command: "view", path: "/src/app/page.tsx" }))
        .toBe("Reading page.tsx");
    });

    test("unknown command falls back to Editing", () => {
      expect(getToolLabel("str_replace_editor", { command: "undo_edit", path: "/src/index.ts" }))
        .toBe("Editing index.ts");
    });

    test("nested path extracts filename", () => {
      expect(getToolLabel("str_replace_editor", { command: "create", path: "/a/b/c/deep.tsx" }))
        .toBe("Creating deep.tsx");
    });
  });

  describe("file_manager", () => {
    test("rename command shows old and new filename", () => {
      expect(getToolLabel("file_manager", { command: "rename", path: "/src/Foo.tsx", new_path: "/src/Bar.tsx" }))
        .toBe("Renaming Foo.tsx → Bar.tsx");
    });

    test("delete command", () => {
      expect(getToolLabel("file_manager", { command: "delete", path: "/src/OldComponent.tsx" }))
        .toBe("Deleting OldComponent.tsx");
    });
  });

  test("unknown tool returns toolName", () => {
    expect(getToolLabel("some_unknown_tool", { path: "/src/file.ts" }))
      .toBe("some_unknown_tool");
  });
});

// --- ToolInvocationBadge render tests ---

describe("ToolInvocationBadge", () => {
  test("shows friendly label for create command", () => {
    render(
      <ToolInvocationBadge
        toolInvocation={{ toolName: "str_replace_editor", state: "call", args: { command: "create", path: "/src/Button.tsx" } }}
      />
    );
    expect(screen.getByText("Creating Button.tsx")).toBeDefined();
  });

  test("shows spinner while in progress", () => {
    const { container } = render(
      <ToolInvocationBadge
        toolInvocation={{ toolName: "str_replace_editor", state: "call", args: { command: "create", path: "/src/Button.tsx" } }}
      />
    );
    expect(container.querySelector(".animate-spin")).toBeTruthy();
    expect(container.querySelector(".bg-emerald-500")).toBeFalsy();
  });

  test("shows green dot when done", () => {
    const { container } = render(
      <ToolInvocationBadge
        toolInvocation={{ toolName: "str_replace_editor", state: "result", args: { command: "create", path: "/src/Button.tsx" }, result: "ok" }}
      />
    );
    expect(container.querySelector(".bg-emerald-500")).toBeTruthy();
    expect(container.querySelector(".animate-spin")).toBeFalsy();
  });

  test("shows spinner when state is result but result is null", () => {
    const { container } = render(
      <ToolInvocationBadge
        toolInvocation={{ toolName: "str_replace_editor", state: "result", args: { command: "create", path: "/src/Button.tsx" }, result: null }}
      />
    );
    expect(container.querySelector(".animate-spin")).toBeTruthy();
  });

  test("shows friendly label for file_manager delete", () => {
    render(
      <ToolInvocationBadge
        toolInvocation={{ toolName: "file_manager", state: "result", args: { command: "delete", path: "/src/Old.tsx" }, result: { success: true } }}
      />
    );
    expect(screen.getByText("Deleting Old.tsx")).toBeDefined();
  });

  test("shows friendly label for rename", () => {
    render(
      <ToolInvocationBadge
        toolInvocation={{ toolName: "file_manager", state: "call", args: { command: "rename", path: "/src/Foo.tsx", new_path: "/src/Bar.tsx" } }}
      />
    );
    expect(screen.getByText("Renaming Foo.tsx → Bar.tsx")).toBeDefined();
  });
});
