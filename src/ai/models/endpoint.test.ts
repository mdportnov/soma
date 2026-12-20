import { describe, expect, it } from "vitest";
import { normalizeEndpoint, resolveEndpoint } from "./endpoint";

const D = "http://localhost:11434";

describe("normalizeEndpoint", () => {
  it.each([
    ["", D],
    ["   ", D],
    ["localhost:1234", "http://localhost:1234"],
    ["http://localhost:1234/v1", "http://localhost:1234"],
    ["http://localhost:1234/v1/", "http://localhost:1234"],
    ["http://127.0.0.1:11434/api", "http://127.0.0.1:11434"],
    ["http://localhost:1234/api/v0", "http://localhost:1234"],
    ["HTTP://LOCALHOST:8080/", "http://localhost:8080"],
    ["https://localhost:8443", "https://localhost:8443"],
    ["http://localhost:80", "http://localhost"],
    ["http://localhost:9000/proxy/ollama", "http://localhost:9000/proxy/ollama"],
  ])("%j → %s", (input, url) => {
    expect(normalizeEndpoint(input, D)).toEqual({ ok: true, url });
  });

  it.each([
    ["http://192.168.1.10:11434", "notLocal"],
    ["http://localhost.evil.com", "notLocal"],
    ["https://api.example.com", "notLocal"],
    ["ftp://localhost", "invalid"],
    ["http://user:pw@localhost:1", "invalid"],
    ["http://localhost:1/?x=1", "invalid"],
    ["http://local host", "invalid"],
    ["http://localhost:99999", "invalid"],
  ])("%j is refused (%s)", (input, reason) => {
    expect(normalizeEndpoint(input, D)).toEqual({ ok: false, reason });
  });

  it("resolves a bad saved value to the default", () => {
    expect(resolveEndpoint(undefined, D)).toBe(D);
    expect(resolveEndpoint("http://10.0.0.2:1", D)).toBe(D);
    expect(resolveEndpoint("127.0.0.1:5000/v1", D)).toBe("http://127.0.0.1:5000");
  });
});
