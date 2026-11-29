import { describe, expect, it } from "vitest";
import { isPrivateNetworkHost } from "../src/server/local-network";

describe("isPrivateNetworkHost", () => {
  it("allows loopback and private LAN hosts", () => {
    for (const host of [
      "localhost",
      "localhost:4317",
      "127.0.0.1",
      "127.0.0.1:4317",
      "[::1]",
      "[::1]:4317",
      "::1",
      "192.168.2.14",
      "192.168.2.14:4317",
      "10.0.0.1",
      "172.16.0.1",
      "172.31.255.254:4317",
      "my-mac.local",
      "my-mac.local:4317",
    ]) {
      expect(isPrivateNetworkHost(host), host).toBe(true);
    }
  });

  it("rejects public domains, public IPs, and malformed hosts", () => {
    for (const host of [
      "",
      "example.org",
      "diffu.app:443",
      "8.8.8.8",
      "172.15.0.1",
      "172.32.0.1",
      "192.167.1.1",
      "192.168.1.256",
      "192.168.01.1",
      "evil.local.example.com",
    ]) {
      expect(isPrivateNetworkHost(host), host).toBe(false);
    }
  });
});
