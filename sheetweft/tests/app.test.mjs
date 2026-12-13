import test from "node:test";
import assert from "node:assert/strict";
import { installDOM } from "../../scripts/dom.mjs";
const dom = installDOM();
const { createElement } = await import("react");
const { render, screen, fireEvent, cleanup } = await import("@testing-library/react");
const { default: App } = await import("../app/page.tsx");
const setup = () => render(createElement(App));
const button = (name) => screen.getByRole("button", { name });
const click = (name) => fireEvent.click(button(name));
const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
test.afterEach(() => {
  cleanup();
  localStorage.clear();
});
test.after(() => dom.window.close());
test("interactive sample shows ten cards, flips the backs and toggles non-printing labels", () => {
  setup();
  assert.equal(document.querySelectorAll(".sheet-paper image").length, 10);
  assert.ok(screen.getByRole("img", { name: /front of sheet 1/ }));
  click("Back");
  assert.ok(screen.getByRole("img", { name: /back of sheet 1/ }));
  assert.equal(
    document.querySelector(".sheet-paper image").getAttribute("href"),
    "/examples/back-0.svg",
  );
  click("Show guides");
  assert.equal(document.querySelectorAll(".sheet-paper text").length, 10);
  click("More copies");
  click("Next sheet");
  assert.equal(document.querySelectorAll(".sheet-paper image").length, 5);
  click("Export PDF");
  assert.ok(screen.getByText("Export sample PDF"));
  assert.ok(button("Download PDF"));
});
test("clear sample removes all pages and a direct source link remains available", () => {
  setup();
  click("Clear samples");
  assert.equal(button("Export PDF").disabled, true);
  assert.equal(document.querySelectorAll(".sheet-paper image").length, 0);
  click("Try sample artwork");
  assert.equal(button("Export PDF").disabled, false);
  const source = screen.getByRole("link", { name: "Source code on GitHub" });
  assert.equal(source.href, "https://github.com/ToBeUnkn0wn/sheetweft");
  assert.equal(source.hasAttribute("download"), false);
});
test("changing paper, flip and offsets updates the preview and reusable presets omit source files", () => {
  setup();
  click("Layout");
  change(/Paper size/, "a4");
  click("mm");
  click("Alignment");
  click("Short edge");
  change(/Right \(\+\)/, "1.5");
  click("Presets");
  change("Preset name", "Test feeder");
  click("Save");
  const stored = localStorage.getItem("sheetweft:layouts:1"),
    [saved] = JSON.parse(stored);
  assert.equal(saved.settings.paperW, 210);
  assert.equal(saved.settings.flip, "short");
  assert.equal(saved.settings.dx, 1.5);
  assert.ok(!stored.includes(".pdf") && !stored.includes(".svg") && !stored.includes("data:"));
  click("Close dialog");
  click("Reset offsets");
  click("Presets");
  click(/^Test feeder/);
  assert.equal(screen.getByLabelText(/Right \(\+\)/).value, "1.5");
});
