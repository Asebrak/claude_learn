import { describe, test, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useAuth } from "@/hooks/use-auth";

// Mock next/navigation
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

// Mock server actions
vi.mock("@/actions", () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("@/actions/get-projects", () => ({
  getProjects: vi.fn(),
}));

vi.mock("@/actions/create-project", () => ({
  createProject: vi.fn(),
}));

vi.mock("@/lib/anon-work-tracker", () => ({
  getAnonWorkData: vi.fn(),
  clearAnonWork: vi.fn(),
}));

import { signIn as signInAction, signUp as signUpAction } from "@/actions";
import { getProjects } from "@/actions/get-projects";
import { createProject } from "@/actions/create-project";
import { getAnonWorkData, clearAnonWork } from "@/lib/anon-work-tracker";

describe("useAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getAnonWorkData as any).mockReturnValue(null);
  });

  // --- initial state ---

  test("returns isLoading as false initially", () => {
    const { result } = renderHook(() => useAuth());
    expect(result.current.isLoading).toBe(false);
  });

  test("exposes signIn and signUp functions", () => {
    const { result } = renderHook(() => useAuth());
    expect(typeof result.current.signIn).toBe("function");
    expect(typeof result.current.signUp).toBe("function");
  });

  // --- signIn happy paths ---

  test("signIn sets isLoading to true while in flight then resets to false", async () => {
    let resolveSignIn!: (v: any) => void;
    (signInAction as any).mockReturnValue(
      new Promise((r) => (resolveSignIn = r))
    );
    (getProjects as any).mockResolvedValue([]);
    (createProject as any).mockResolvedValue({ id: "new-1" });

    const { result } = renderHook(() => useAuth());

    let signInPromise: Promise<any>;
    act(() => {
      signInPromise = result.current.signIn("a@b.com", "password");
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolveSignIn({ success: true });
      await signInPromise;
    });

    expect(result.current.isLoading).toBe(false);
  });

  test("signIn returns the result from the action", async () => {
    (signInAction as any).mockResolvedValue({ success: true });
    (getProjects as any).mockResolvedValue([{ id: "proj-1" }]);

    const { result } = renderHook(() => useAuth());

    let returnVal: any;
    await act(async () => {
      returnVal = await result.current.signIn("a@b.com", "password");
    });

    expect(returnVal).toEqual({ success: true });
  });

  test("signIn redirects to existing project when no anon work", async () => {
    (signInAction as any).mockResolvedValue({ success: true });
    (getProjects as any).mockResolvedValue([{ id: "proj-42" }]);

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.signIn("a@b.com", "password");
    });

    expect(mockPush).toHaveBeenCalledWith("/proj-42");
    expect(createProject).not.toHaveBeenCalled();
  });

  test("signIn creates a new project and redirects when no projects exist and no anon work", async () => {
    (signInAction as any).mockResolvedValue({ success: true });
    (getProjects as any).mockResolvedValue([]);
    (createProject as any).mockResolvedValue({ id: "brand-new" });

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.signIn("a@b.com", "password");
    });

    expect(createProject).toHaveBeenCalledWith(
      expect.objectContaining({ messages: [], data: {} })
    );
    expect(mockPush).toHaveBeenCalledWith("/brand-new");
  });

  test("signIn migrates anon work, clears it, and redirects", async () => {
    const anonWork = {
      messages: [{ role: "user", content: "hello" }],
      fileSystemData: { "/app.tsx": { type: "file", content: "export default () => <div/>" } },
    };
    (getAnonWorkData as any).mockReturnValue(anonWork);
    (signInAction as any).mockResolvedValue({ success: true });
    (createProject as any).mockResolvedValue({ id: "anon-proj" });

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.signIn("a@b.com", "password");
    });

    expect(createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: anonWork.messages,
        data: anonWork.fileSystemData,
      })
    );
    expect(clearAnonWork).toHaveBeenCalled();
    expect(getProjects).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith("/anon-proj");
  });

  test("signIn skips post-sign-in logic when action returns success: false", async () => {
    (signInAction as any).mockResolvedValue({
      success: false,
      error: "Invalid credentials",
    });

    const { result } = renderHook(() => useAuth());
    let returnVal: any;
    await act(async () => {
      returnVal = await result.current.signIn("a@b.com", "wrong");
    });

    expect(returnVal).toEqual({ success: false, error: "Invalid credentials" });
    expect(getProjects).not.toHaveBeenCalled();
    expect(createProject).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  // --- signUp happy paths ---

  test("signUp sets isLoading to true while in flight then resets", async () => {
    let resolveSignUp!: (v: any) => void;
    (signUpAction as any).mockReturnValue(
      new Promise((r) => (resolveSignUp = r))
    );
    (getProjects as any).mockResolvedValue([]);
    (createProject as any).mockResolvedValue({ id: "new-2" });

    const { result } = renderHook(() => useAuth());

    let signUpPromise: Promise<any>;
    act(() => {
      signUpPromise = result.current.signUp("a@b.com", "password1");
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolveSignUp({ success: true });
      await signUpPromise;
    });

    expect(result.current.isLoading).toBe(false);
  });

  test("signUp returns the result from the action", async () => {
    (signUpAction as any).mockResolvedValue({ success: true });
    (getProjects as any).mockResolvedValue([{ id: "proj-99" }]);

    const { result } = renderHook(() => useAuth());
    let returnVal: any;
    await act(async () => {
      returnVal = await result.current.signUp("new@user.com", "password1");
    });

    expect(returnVal).toEqual({ success: true });
  });

  test("signUp redirects to existing project after successful registration", async () => {
    (signUpAction as any).mockResolvedValue({ success: true });
    (getProjects as any).mockResolvedValue([{ id: "proj-7" }]);

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.signUp("new@user.com", "password1");
    });

    expect(mockPush).toHaveBeenCalledWith("/proj-7");
  });

  test("signUp migrates anon work after registration", async () => {
    const anonWork = {
      messages: [{ role: "user", content: "build me a button" }],
      fileSystemData: { "/button.tsx": { type: "file", content: "<button/>" } },
    };
    (getAnonWorkData as any).mockReturnValue(anonWork);
    (signUpAction as any).mockResolvedValue({ success: true });
    (createProject as any).mockResolvedValue({ id: "migrated-proj" });

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.signUp("new@user.com", "password1");
    });

    expect(createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: anonWork.messages,
        data: anonWork.fileSystemData,
      })
    );
    expect(clearAnonWork).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith("/migrated-proj");
  });

  test("signUp skips post-sign-in logic when action returns success: false", async () => {
    (signUpAction as any).mockResolvedValue({
      success: false,
      error: "Email already registered",
    });

    const { result } = renderHook(() => useAuth());
    let returnVal: any;
    await act(async () => {
      returnVal = await result.current.signUp("existing@user.com", "password1");
    });

    expect(returnVal).toEqual({
      success: false,
      error: "Email already registered",
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  // --- edge cases ---

  test("anon work with empty messages list does not trigger migration", async () => {
    // getAnonWorkData returns an object but messages is empty
    (getAnonWorkData as any).mockReturnValue({ messages: [], fileSystemData: {} });
    (signInAction as any).mockResolvedValue({ success: true });
    (getProjects as any).mockResolvedValue([{ id: "proj-1" }]);

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.signIn("a@b.com", "password");
    });

    // Should fall through to getProjects, not createProject from anon work
    expect(getProjects).toHaveBeenCalled();
    expect(clearAnonWork).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith("/proj-1");
  });

  test("isLoading resets to false even when signIn action throws", async () => {
    (signInAction as any).mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useAuth());

    await act(async () => {
      await expect(result.current.signIn("a@b.com", "password")).rejects.toThrow(
        "Network error"
      );
    });

    expect(result.current.isLoading).toBe(false);
  });

  test("isLoading resets to false even when signUp action throws", async () => {
    (signUpAction as any).mockRejectedValue(new Error("Server error"));

    const { result } = renderHook(() => useAuth());

    await act(async () => {
      await expect(
        result.current.signUp("a@b.com", "password1")
      ).rejects.toThrow("Server error");
    });

    expect(result.current.isLoading).toBe(false);
  });

  test("new project name includes a random number suffix when no projects exist", async () => {
    (signInAction as any).mockResolvedValue({ success: true });
    (getProjects as any).mockResolvedValue([]);
    (createProject as any).mockResolvedValue({ id: "rand-proj" });

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.signIn("a@b.com", "password");
    });

    const callArg = (createProject as any).mock.calls[0][0];
    expect(callArg.name).toMatch(/^New Design #\d+$/);
  });
});
