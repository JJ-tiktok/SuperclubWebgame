import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { DEV_USERS, isDevAuthBypassEnabled, isLocalHost, resolveDevUser } from "@/lib/auth/dev-users";

const env = process.env as Record<string, string | undefined>;
const original = { NODE_ENV: env.NODE_ENV, DEV_AUTH_BYPASS: env.DEV_AUTH_BYPASS };

describe("local test mode", () => {
  afterEach(() => {
    env.NODE_ENV = original.NODE_ENV;
    env.DEV_AUTH_BYPASS = original.DEV_AUTH_BYPASS;
  });

  it("is only on in development with the flag", () => {
    env.DEV_AUTH_BYPASS = "1";
    env.NODE_ENV = "production";
    assert.equal(isDevAuthBypassEnabled(), false);
    env.NODE_ENV = "development";
    assert.equal(isDevAuthBypassEnabled(), true);
    env.DEV_AUTH_BYPASS = undefined;
    assert.equal(isDevAuthBypassEnabled(), false);
  });

  it("accepts only local hosts", () => {
    assert.equal(isLocalHost("localhost:3000"), true);
    assert.equal(isLocalHost("127.0.0.1:3000"), true);
    assert.equal(isLocalHost("superclub-webgame.vercel.app"), false);
    assert.equal(isLocalHost("localhost.evil.com"), false);
    assert.equal(isLocalHost(null), false);
  });

  it("falls back to the first test player for unknown cookies", () => {
    assert.equal(resolveDevUser("dev-user-3").userId, "dev-user-3");
    assert.equal(resolveDevUser("someone").userId, DEV_USERS[0].userId);
  });
});
