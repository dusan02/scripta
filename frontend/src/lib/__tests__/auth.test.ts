/**
 * Unit tests for src/lib/auth.ts — NextAuth configuration.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

process.env.NEXTAUTH_SECRET ||= "test-secret-test-secret-test-secret";

const { authOptions } = require("@/lib/auth") as typeof import("@/lib/auth");

describe("auth.ts — NextAuth pages", () => {
  it("uses the branded login page for sign-in errors", () => {
    assert.equal(authOptions.pages?.signIn, "/login");
    assert.equal(authOptions.pages?.error, "/login");
  });
});
