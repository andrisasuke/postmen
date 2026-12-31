import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import NameTooltip from "./NameTooltip.vue";

let wrapper: VueWrapper<InstanceType<typeof NameTooltip>>;
let anchor: HTMLButtonElement;
const tip = () => document.querySelector<HTMLElement>('[data-testid="name-tooltip"]');
const wait = (ms = 300) => vi.advanceTimersByTimeAsync(ms);
function show(text: string, clipped?: HTMLElement | null, init: Partial<PointerEvent> = {}, target = anchor) {
  wrapper.vm.show({ currentTarget: target, pointerType: "mouse", buttons: 0, ...init } as unknown as PointerEvent, text, clipped);
}
function sized(scrollWidth: number, clientWidth: number) {
  const element = document.createElement("span");
  vi.spyOn(element, "scrollWidth", "get").mockReturnValue(scrollWidth);
  vi.spyOn(element, "clientWidth", "get").mockReturnValue(clientWidth);
  return element;
}
beforeEach(() => {
  vi.useFakeTimers();
  anchor = document.body.appendChild(document.createElement("button"));
  wrapper = mount(NameTooltip, { attachTo: document.body });
});
afterEach(() => {
  wrapper.unmount(); document.body.replaceChildren();
  vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals();
});

it("shows the full name after 300 ms", async () => {
  show("A very long request name");
  await wait(299);
  expect(tip()).toBeNull();
  await wait(1);
  expect(tip()?.textContent).toBe("A very long request name");
  expect(tip()?.getAttribute("role")).toBe("tooltip");
});

it("skips names that fit when a clipped element is given", async () => {
  show("Fits", sized(100, 100)); await wait();
  expect(tip()).toBeNull();
  show("Clipped", sized(101, 100)); await wait();
  expect(tip()?.textContent).toBe("Clipped");
  show("Missing", null); await wait();
  expect(tip()).toBeNull();
});

it("shows only the last anchor when the pointer sweeps", async () => {
  const other = document.body.appendChild(document.createElement("button"));
  show("A"); await wait(200);
  show("B", undefined, {}, other); await wait();
  expect(document.querySelectorAll('[data-testid="name-tooltip"]')).toHaveLength(1);
  expect(tip()?.textContent).toBe("B");
});

it("hides and cancels a pending show", async () => {
  show("Pending"); await wait(200);
  wrapper.vm.hide(); await wait(400);
  expect(tip()).toBeNull();
  show("Visible"); await wait();
  wrapper.vm.hide(); await wait(0);
  expect(tip()).toBeNull();
});

it.each([
  ["pointerdown", document], ["contextmenu", document], ["dragstart", document],
  ["scroll", window], ["resize", window], ["blur", window], ["keydown", window],
] as const)("dismisses on each interaction: %s", async (type, target) => {
  show("Pending"); await wait(200);
  target.dispatchEvent(new Event(type)); await wait(400);
  expect(tip()).toBeNull();
  show("Visible"); await wait();
  expect(tip()).not.toBeNull();
  target.dispatchEvent(new Event(type)); await wait(0);
  expect(tip()).toBeNull();
});

it("leaves Escape available to other handlers", async () => {
  show("Name"); await wait();
  const listener = vi.fn();
  window.addEventListener("keydown", listener);
  const event = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
  window.dispatchEvent(event);
  window.removeEventListener("keydown", listener);
  expect(event.defaultPrevented).toBe(false);
  expect(listener).toHaveBeenCalledOnce();
});

it("ignores touch, pressed buttons and empty names", async () => {
  show("Touch", undefined, { pointerType: "touch" }); await wait();
  expect(tip()).toBeNull();
  show("Pressed", undefined, { buttons: 1 }); await wait();
  expect(tip()).toBeNull();
  show(""); await wait();
  expect(tip()).toBeNull();
});

it.each(["menu", "dialog"])("stays closed while a menu or dialog is open: %s", async role => {
  show("Name"); await wait(200);
  document.body.appendChild(document.createElement("div")).setAttribute("role", role);
  await wait(100);
  expect(tip()).toBeNull();
});

it("does not show for a removed anchor or after unmount", async () => {
  show("Removed"); await wait(200);
  anchor.remove(); await wait(400);
  expect(tip()).toBeNull();
  document.body.appendChild(anchor);
  show("Unmounted"); await wait(200);
  wrapper.unmount(); await wait(400);
  expect(tip()).toBeNull();
});

it("keeps the tooltip inside the window", async () => {
  vi.stubGlobal("innerWidth", 1000); vi.stubGlobal("innerHeight", 700);
  let box = { left: 900, top: 100, bottom: 130 };
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return (this === anchor ? box : { width: 300, height: 40 }) as DOMRect;
  });
  show("Right edge"); await wait();
  expect(tip()?.style.left).toBe("692px");
  expect(tip()?.style.top).toBe("136px");
  box = { left: 900, top: 670, bottom: 695 };
  show("Bottom edge"); await wait();
  expect(tip()?.style.top).toBe("624px");
});

it("renders markup as text", async () => {
  show("<b>x</b>"); await wait();
  expect(tip()?.textContent).toBe("<b>x</b>");
  expect(tip()?.querySelector("b")).toBeNull();
});
