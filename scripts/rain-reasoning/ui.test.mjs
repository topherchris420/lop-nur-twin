// Synthetic DOM contract. This does not substitute for a real-browser run.
import { test } from "node:test";
import assert from "node:assert/strict";
class Element {
  listeners = {};
  children = [];
  value = "";
  textContent = "";
  disabled = false;
  addEventListener(k, fn) {
    this.listeners[k] = fn;
  }
  replaceChildren(...children) {
    this.children = children;
  }
  setAttribute(k, v) {
    this[k] = v;
  }
  fire(k) {
    this.listeners[k]?.({ preventDefault() {} });
  }
}
test("actual UI module steps, completes, refuses invalid input and limits graphs", async () => {
  const ids = new Map();
  globalThis.document = {
    getElementById(id) {
      if (!ids.has(id)) ids.set(id, new Element());
      return ids.get(id);
    },
    createElement() {
      return new Element();
    },
  };
  const $ = (id) => document.getElementById(id);
  $("bits").value = "0110101";
  $("layout").value = "0";
  $("budget").value = "49";
  await import("../../public/rain-reasoning/workshop.js");
  assert.match($("parity-status").textContent, /Pass 0\/7/);
  assert.equal($("parity-prev").disabled, true);
  $("parity-next").fire("click");
  assert.match($("parity-status").textContent, /Pass 1\/7/);
  $("parity-end").fire("click");
  assert.match($("parity-status").textContent, /MATCH/);
  $("bits").value = "10bad";
  $("parity-form").fire("submit");
  assert.match($("parity-error").textContent, /Previous prepared trace retained/);
  assert.match($("parity-status").textContent, /0110101/);
  $("maze-end").fire("click");
  assert.match($("maze-status").textContent, /solved.*MATCH/);
  assert.equal($("maze-grid").children.length, 49);
  $("layout").value = "2";
  $("maze-form").fire("submit");
  $("maze-end").fire("click");
  assert.match($("maze-status").textContent, /unreachable.*MATCH/);
  $("layout").value = "0";
  $("budget").value = "0";
  $("maze-form").fire("submit");
  assert.match($("maze-status").textContent, /budget-exhausted.*Unresolved/);
  $("budget").value = "50";
  $("maze-form").fire("submit");
  assert.match($("maze-error").textContent, /Previous prepared trace retained/);
  delete globalThis.document;
});
