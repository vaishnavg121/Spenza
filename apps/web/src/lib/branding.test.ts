import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import manifest from "../app/manifest";

it("preloads both install sizes with distinct regular and maskable artwork", () => {
  const worker = readFileSync("public/sw.js", "utf8");
  const icons = manifest().icons ?? [];
  for (const purpose of ["any", "maskable"]) {
    for (const width of [192, 512]) {
      const icon = icons.find((entry) => entry.purpose === purpose && entry.sizes === `${width}x${width}`);
      if (!icon) throw new Error(`Missing ${purpose} icon at ${width}`);
      expect(worker).toContain(`"${icon.src}"`);
      const path = new URL(icon.src, "https://spenza.example").pathname;
      const bytes = readFileSync("public" + path);
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([width, width]);
    }
  }
});

it("includes small tab and large desktop favicon frames", () => {
  const ico = readFileSync("src/app/favicon.ico");
  expect(ico.readUInt16LE(2)).toBe(1);
  const frames = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + 16 * i] || 256);
  expect(frames).toEqual([16, 32, 48, 64, 128, 256]);
});
