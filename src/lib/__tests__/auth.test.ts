// @vitest-environment node
import { describe, test, expect, vi, beforeEach } from "vitest";
import { SignJWT, jwtVerify } from "jose";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mockCookieStore = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(() => Promise.resolve(mockCookieStore)),
}));

import { createSession, getSession, deleteSession, verifySession } from "../auth";

const TEST_SECRET = new TextEncoder().encode("development-secret-key");

async function makeToken(
  payload: Record<string, unknown>,
  expiresIn: string = "7d"
) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(expiresIn)
    .setIssuedAt()
    .sign(TEST_SECRET);
}

beforeEach(() => vi.clearAllMocks());

// ---------------------------------------------------------------------------
// createSession
// ---------------------------------------------------------------------------

describe("createSession", () => {
  test("sets auth-token cookie", async () => {
    await createSession("user-1", "a@example.com");
    expect(mockCookieStore.set).toHaveBeenCalledOnce();
    expect(mockCookieStore.set.mock.calls[0][0]).toBe("auth-token");
  });

  test("cookie is httpOnly with lax sameSite and root path", async () => {
    await createSession("user-1", "a@example.com");
    const options = mockCookieStore.set.mock.calls[0][2];
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
  });

  test("cookie is NOT secure in non-production", async () => {
    await createSession("user-1", "a@example.com");
    const options = mockCookieStore.set.mock.calls[0][2];
    expect(options.secure).toBe(false);
  });

  test("cookie is secure in production", async () => {
    const original = process.env.NODE_ENV;
    vi.stubEnv("NODE_ENV", "production");

    await createSession("user-1", "a@example.com");
    const options = mockCookieStore.set.mock.calls[0][2];
    expect(options.secure).toBe(true);

    vi.stubEnv("NODE_ENV", original);
  });

  test("token encodes userId and email", async () => {
    await createSession("user-1", "a@example.com");
    const token = mockCookieStore.set.mock.calls[0][1];
    const { payload } = await jwtVerify(token, TEST_SECRET);
    expect(payload.userId).toBe("user-1");
    expect(payload.email).toBe("a@example.com");
  });

  test("cookie expiry is ~7 days from now", async () => {
    const before = Date.now();
    await createSession("user-1", "a@example.com");
    const after = Date.now();
    const expires: Date = mockCookieStore.set.mock.calls[0][2].expires;
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    expect(expires.getTime()).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
    expect(expires.getTime()).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
  });
});

// ---------------------------------------------------------------------------
// getSession
// ---------------------------------------------------------------------------

describe("getSession", () => {
  test("returns null when cookie is absent", async () => {
    mockCookieStore.get.mockReturnValue(undefined);
    expect(await getSession()).toBeNull();
  });

  test("returns session payload for a valid token", async () => {
    const token = await makeToken({ userId: "user-2", email: "b@example.com" });
    mockCookieStore.get.mockReturnValue({ value: token });

    const session = await getSession();
    expect(session?.userId).toBe("user-2");
    expect(session?.email).toBe("b@example.com");
  });

  test("returns null for an expired token", async () => {
    const token = await makeToken({ userId: "user-2", email: "b@example.com" }, "-1s");
    mockCookieStore.get.mockReturnValue({ value: token });
    expect(await getSession()).toBeNull();
  });

  test("returns null for a malformed token", async () => {
    mockCookieStore.get.mockReturnValue({ value: "not.a.jwt" });
    expect(await getSession()).toBeNull();
  });

  test("returns null for a token signed with a different secret", async () => {
    const wrongSecret = new TextEncoder().encode("wrong-secret");
    const token = await new SignJWT({ userId: "user-2" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("7d")
      .sign(wrongSecret);
    mockCookieStore.get.mockReturnValue({ value: token });
    expect(await getSession()).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// deleteSession
// ---------------------------------------------------------------------------

describe("deleteSession", () => {
  test("deletes the auth-token cookie", async () => {
    await deleteSession();
    expect(mockCookieStore.delete).toHaveBeenCalledOnce();
    expect(mockCookieStore.delete).toHaveBeenCalledWith("auth-token");
  });
});

// ---------------------------------------------------------------------------
// verifySession
// ---------------------------------------------------------------------------

describe("verifySession", () => {
  test("returns null when request has no cookie", async () => {
    const req = new NextRequest("http://localhost/");
    expect(await verifySession(req)).toBeNull();
  });

  test("returns session payload for a valid token in request", async () => {
    const token = await makeToken({ userId: "user-3", email: "c@example.com" });
    const req = new NextRequest("http://localhost/", {
      headers: { cookie: `auth-token=${token}` },
    });

    const session = await verifySession(req);
    expect(session?.userId).toBe("user-3");
    expect(session?.email).toBe("c@example.com");
  });

  test("returns null for an expired token in request", async () => {
    const token = await makeToken({ userId: "user-3", email: "c@example.com" }, "-1s");
    const req = new NextRequest("http://localhost/", {
      headers: { cookie: `auth-token=${token}` },
    });
    expect(await verifySession(req)).toBeNull();
  });

  test("returns null for a malformed token in request", async () => {
    const req = new NextRequest("http://localhost/", {
      headers: { cookie: "auth-token=garbage" },
    });
    expect(await verifySession(req)).toBeNull();
  });

  test("returns null when a different cookie is present but not auth-token", async () => {
    const req = new NextRequest("http://localhost/", {
      headers: { cookie: "session=abc123" },
    });
    expect(await verifySession(req)).toBeNull();
  });
});
