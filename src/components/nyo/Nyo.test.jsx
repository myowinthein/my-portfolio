import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Nyo from "./Nyo";
import { frameMetrics, NYO_SHEETS } from "../../../utils/nyo-art";
import { NYO_SIZE } from "../../../utils/nyo-config";

let loaders;
vi.mock("./assets", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, createNyoAssetLoader(options) {
    const loader = actual.createNyoAssetLoader(options); loaders.push(loader); return loader;
  } };
});

let images;
let media;
let pendingFrame;

beforeEach(() => {
  localStorage.clear();
  images = []; loaders = [];
  media = { desktop: true, reduced: false };
  pendingFrame = null;
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", (query) => ({
    matches: query.includes("reduced-motion") ? media.reduced : media.desktop,
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("Image", class { constructor() { images.push(this); } });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("requestAnimationFrame", vi.fn((callback) => { pendingFrame = callback; return 1; }));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});

afterEach(() => {
  document.querySelectorAll(".tab-panel_list, [role=dialog], .custom-overlay").forEach(element => element.remove());
  vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals();
});

function loadSprite({ warm = true } = {}) {
  act(() => { images[0].onload(); });
  // Controller scenarios explicitly request the optional sheets. Deferred
  // page-load/idle behaviour and real decode promises are covered in assets.test.
  if (warm) act(() => { for (const name of ['extra', 'actions', 'special']) loaders[0].request(name); });
}

function setSection(root, className, platformTop = 340) {
  root.innerHTML = `<section class="${className}"><div class="title-section"><h1>Page title</h1><span class="title-bg" aria-hidden="true">BACKGROUND</span></div><div data-nyo-platform=""></div></section>`;
  for (const [element, left, top, width, height] of [
    [root.querySelector('h1'), 100, 120, 700, 60],
    [root.querySelector('.title-bg'), 80, 100, 800, 100],
    [root.querySelector('[data-nyo-platform]'), 200, platformTop, 450, 25],
  ]) {
    element.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height });
    element.getClientRects = () => [element.getBoundingClientRect()];
  }
}

function spriteCenter(sprite) {
  return Number(sprite.style.transform.match(/translate3d\(([-.\d]+)px/)[1]) + parseFloat(sprite.style.transformOrigin);
}

describe("Nyo always-on visibility", () => {
  it('keeps mobile interaction assets demand-loaded', () => {
    media.desktop = false;
    render(<Nyo sceneKey={1} />); loadSprite({ warm: false });
    act(() => { pendingFrame(performance.now()); });
    expect(images).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Pet Nyo' }));
    expect(images.map(image => image.src)).toEqual([NYO_SHEETS.core.url, NYO_SHEETS.actions.url]);
  });

  it('caches stable control rectangles and refreshes them throughout overlapping transitions', () => {
    media.reduced = true;
    const root = document.createElement('main'); root.className = 'tab-panel_list';
    const link = document.createElement('a'); link.href = '/work'; root.append(link); document.body.append(root);
    let rect = { left: 0, right: 10, top: 0, bottom: 10, width: 10, height: 10 };
    link.getClientRects = vi.fn(() => [{ ...rect }]); link.getBoundingClientRect = () => ({ ...rect });
    render(<Nyo sceneKey={1} />); loadSprite({ warm: false });
    const now = performance.now(); act(() => { pendingFrame(now); }); link.getClientRects.mockClear();
    act(() => { pendingFrame(now + 16); pendingFrame(now + 32); });
    expect(link.getClientRects).not.toHaveBeenCalled();
    const button = screen.getByRole('button', { name: 'Pet Nyo' });
    const [, left, top] = button.style.transform.match(/translate3d\(([-.\d]+)px, ([-.\d]+)px/);
    rect = { left: +left, right: +left + 2, top: +top, bottom: +top + 2, width: 2, height: 2 };
    const transition = (type, propertyName) => fireEvent(link, Object.assign(new Event(type, { bubbles: true }), { propertyName }));
    transition('transitionrun', 'width'); transition('transitionrun', 'height');
    act(() => { pendingFrame(now + 48); });
    expect(link.getClientRects).toHaveBeenCalled(); expect(button.style.pointerEvents).toBe('none');
    transition('transitionend', 'width'); act(() => { pendingFrame(now + 64); }); link.getClientRects.mockClear();
    act(() => { pendingFrame(now + 80); }); expect(link.getClientRects).toHaveBeenCalled();
    transition('transitioncancel', 'height'); act(() => { pendingFrame(now + 96); }); link.getClientRects.mockClear();
    act(() => { pendingFrame(now + 112); }); expect(link.getClientRects).not.toHaveBeenCalled();
    fireEvent.pointerOver(link); act(() => { pendingFrame(now + 128); }); expect(link.getClientRects).toHaveBeenCalled();
    link.getClientRects.mockClear(); fireEvent.scroll(window); act(() => { pendingFrame(now + 144); });
    expect(link.getClientRects).toHaveBeenCalled();
  });

  it.each(['none', 'field', 'pet'].flatMap(focus => ['transitionend', 'transitioncancel'].map(end => ({ focus, end }))))(
    'rides an entering surface with $focus focus through $end', async ({ focus, end }) => {
    vi.spyOn(Math, 'random').mockReturnValue(.9);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    const root = document.createElement('main'); root.className = 'tab-panel_list'; setSection(root, 'about'); document.body.append(root);
    const platform = root.querySelector('[data-nyo-platform]');
    const unrelated = document.createElement('div'); unrelated.setAttribute('data-nyo-platform', '');
    unrelated.getBoundingClientRect = vi.fn(() => ({ left: 100, right: 650, top: 600, bottom: 625, width: 550, height: 25 }));
    unrelated.getClientRects = () => [unrelated.getBoundingClientRect()];
    const bounds = { left: 200, right: 650, top: 340, bottom: 365, width: 450, height: 25 };
    platform.getBoundingClientRect = vi.fn(() => ({ ...bounds }));
    render(<Nyo sceneKey={2} />); loadSprite();
    const now = performance.now();
    for (let frame = 0; frame < 300; frame++) act(() => { pendingFrame(now + frame * 16); });
    await act(async () => {
      root.append(unrelated);
      const input = document.createElement('input'); root.append(input);
      if (focus !== 'none') (focus === 'field' ? input : screen.getByRole('button', { name: 'Pet Nyo' })).focus();
    });
    act(() => { pendingFrame(now + 4800); });
    const sprite = document.querySelector('.nyo-sprite'), surfaceId = sprite.dataset.surface;
    const center = () => Number(sprite.style.transform.match(/translate3d\(([-.\d]+)px/)[1]) + parseFloat(sprite.style.transformOrigin);
    const startX = center();
    const event = type => Object.assign(new Event(type, { bubbles: true }), { propertyName: 'transform' });
    unrelated.getBoundingClientRect.mockClear();
    fireEvent(root.querySelector('section'), event('transitionrun'));
    for (let frame = 1; frame <= 20; frame++) {
      bounds.top -= 1.25; bounds.bottom -= 1.25; bounds.left += .5; bounds.right += .5;
      act(() => { pendingFrame(now + 4800 + frame * 16); });
      expect(Number(sprite.dataset.feet)).toBeCloseTo(bounds.top, 2);
      expect(center()).toBeCloseTo(startX + frame * .5, 1);
      expect(sprite.dataset.surface).toBe(surfaceId);
      expect(requestAnimationFrame).toHaveBeenCalled();
      requestAnimationFrame.mockClear();
    }
    expect(unrelated.getBoundingClientRect.mock.calls.length).toBeLessThanOrEqual(10);
    // Include the final transform between the last sampled frame and its end event.
    bounds.top -= 1.25; bounds.bottom -= 1.25;
    fireEvent(root.querySelector('section'), event(end));
    act(() => { pendingFrame(now + 5152); });
    expect(Number(sprite.dataset.feet)).toBeCloseTo(bounds.top, 2);
    },
  );

  it('notices a dialog opening and closing through style changes', async () => {
    const dialog = document.createElement('div'); dialog.setAttribute('role', 'dialog');
    dialog.style.display = 'none'; dialog.getClientRects = () => [{ width: 400, height: 400 }];
    document.body.append(dialog);
    render(<Nyo sceneKey={1} />); loadSprite();
    const now = performance.now();
    act(() => { pendingFrame(now); });
    const sprite = document.querySelector('.nyo-sprite');
    expect(sprite.dataset.behindDialog).toBe('false');
    await act(async () => { dialog.style.display = 'block'; });
    act(() => { pendingFrame(now + 16); });
    expect(sprite.dataset.behindDialog).toBe('true');
    expect(screen.getByRole('button', { name: 'Pet Nyo' }).style.pointerEvents).toBe('none');
    await act(async () => { dialog.style.display = 'none'; });
    act(() => { pendingFrame(now + 32); });
    expect(sprite.dataset.behindDialog).toBe('false');
  });

  it.each(['field', 'pet'])('falls safely when a supporting surface moves sideways with %s focus', async (focus) => {
    vi.spyOn(Math, 'random').mockReturnValue(.9);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    const root = document.createElement('main'); root.className = 'tab-panel_list'; setSection(root, 'contact'); document.body.append(root);
    render(<Nyo sceneKey={4} />); loadSprite();
    const now = performance.now();
    for (let frame = 0; frame < 300; frame++) act(() => { pendingFrame(now + frame * 16); });
    const sprite = document.querySelector('.nyo-sprite'), oldSurface = sprite.dataset.surface;
    const platform = root.querySelector('[data-nyo-platform]');
    platform.getBoundingClientRect = () => ({ left: 700, right: 950, top: 340, bottom: 365, width: 250, height: 25 });
    await act(async () => {
      const field = document.createElement('input'); root.append(field);
      if (focus === 'field') field.focus();
      else screen.getByRole('button', { name: 'Pet Nyo' }).focus();
    });
    for (let frame = 300; frame < 330; frame++) act(() => { pendingFrame(now + frame * 16); });
    expect(sprite.dataset.surface).not.toBe(oldSurface);
    expect(Number(sprite.dataset.feet)).toBeGreaterThan(340);
  });

  it.each(Array.from({ length: 8 }, (_, mask) => mask))('renders safely with optional atlas availability %s', async mask => {
    vi.spyOn(Math, 'random').mockReturnValue(.9);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    const root = document.createElement('main'); root.className = 'tab-panel_list'; setSection(root, 'portfolio'); document.body.append(root);
    render(<Nyo sceneKey={1} />); loadSprite();
    const loadedSheets = ['core'];
    for (const [index, sheet] of ['extra', 'actions', 'special'].entries()) if (mask & (1 << index)) {
      await act(async () => { images[index + 1].onload(); });
      loadedSheets.push(sheet);
    }
    const sprite = document.querySelector('.nyo-sprite'), now = performance.now();
    for (let frame = 0; frame < 400; frame++) {
      act(() => { pendingFrame(now + frame * 16); });
      expect(loadedSheets).toContain(sprite.dataset.art);
      expect(sprite.style.transform).not.toMatch(/NaN|Infinity/);
      expect(parseFloat(sprite.style.height) * Number(sprite.dataset.artScale)).toBeLessThanOrEqual(NYO_SIZE.height + .1);
    }
  });

  it.each([[1, 'portfolio'], [2, 'about'], [3, 'blog'], [4, 'contact']])('roams desktop section %s without pinning to its page title', (sceneKey, className) => {
    vi.spyOn(Math, 'random').mockReturnValue(.9);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    const root = document.createElement('main'); root.className = 'tab-panel_list'; setSection(root, className); document.body.append(root);
    let selected;
    vi.spyOn(document, 'createRange').mockImplementation(() => ({
      selectNodeContents: node => { selected = node; },
      getClientRects: () => [(selected.nodeType === Node.TEXT_NODE ? selected.parentElement : selected).getBoundingClientRect()],
    }));
    render(<Nyo sceneKey={sceneKey} />); loadSprite();
    const now = performance.now();
    for (let frame = 0; frame < 300; frame++) act(() => { pendingFrame(now + frame * 16); });
    const sprite = document.querySelector('.nyo-sprite');
    expect(sprite.dataset.surface).not.toBe('perch');
    expect(sprite.dataset.animation).toBe('walk');
    expect(Number(sprite.dataset.feet)).toBe(340);
    const center = Number(sprite.style.transform.match(/translate3d\(([-.\d]+)px/)[1]) + parseFloat(sprite.style.transformOrigin);
    expect(center).toBeGreaterThan(300);
  });

  it('keeps moving after navigating through Work, Profile, Writing and Contact', () => {
    vi.spyOn(Math, 'random').mockReturnValue(.9);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    const root = document.createElement('main'); root.className = 'tab-panel_list'; setSection(root, 'portfolio'); document.body.append(root);
    const view = render(<Nyo sceneKey={1} />); loadSprite();
    let now = performance.now();
    for (let frame = 0; frame < 300; frame++) act(() => { pendingFrame(now + frame * 16); });
    now += 4800;
    const sprite = document.querySelector('.nyo-sprite');
    for (const [sceneKey, className] of [[2, 'about'], [3, 'blog'], [4, 'contact']]) {
      const before = Number(sprite.dataset.energy);
      setSection(root, className); view.rerender(<Nyo sceneKey={sceneKey} />);
      const positions = [];
      for (let frame = 0; frame < 300; frame++) {
        act(() => { pendingFrame(now + frame * 16); });
        positions.push(spriteCenter(sprite));
      }
      now += 4800;
      expect(sprite.dataset.surface).not.toBe('perch');
      expect(Math.max(...positions) - Math.min(...positions)).toBeGreaterThan(20);
      expect(Number(sprite.dataset.energy)).toBeLessThan(before + 1);
    }
  });

  it("waits for selection dragging to finish before considering a visit", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    render(<Nyo sceneKey={0} />);
    loadSprite();
    const now = performance.now();
    for (let i = 0; i < 100; i++) act(() => { pendingFrame(now + i * 16); });
    const root = document.createElement("main"); root.className = "tab-panel_list";
    const paragraph = document.createElement("p"); paragraph.textContent = "Selected project description";
    root.appendChild(paragraph); document.body.appendChild(root);
    const range = document.createRange(); range.selectNodeContents(paragraph);
    range.getClientRects = () => [{ left: 100, right: 280, top: 650, bottom: 670, width: 180, height: 20 }];
    range.cloneRange = () => range;
    vi.spyOn(window, "getSelection").mockReturnValue({ isCollapsed: false, rangeCount: 1, getRangeAt: () => range });
    fireEvent.pointerDown(paragraph);
    fireEvent(document, new Event("selectionchange"));
    act(() => { vi.advanceTimersByTime(500); pendingFrame(now + 1616); });
    expect(document.querySelector(".nyo-sprite").dataset.intention).not.toBe("selection");
    fireEvent.pointerUp(paragraph);
    act(() => { vi.advanceTimersByTime(350); pendingFrame(now + 1632); });
    expect(document.querySelector(".nyo-sprite").dataset.intention).toBe("selection");
    root.remove();
  });
  it("shows an emoji when petted without bringing back visibility controls", () => {
    media.desktop = false;
    render(<Nyo sceneKey={0} />);
    loadSprite();
    act(() => { pendingFrame(performance.now()); });
    fireEvent.click(screen.getByRole("button", { name: "Pet Nyo" }));
    act(() => { pendingFrame(performance.now() + 16); });
    expect(document.querySelector(".nyo-reaction").textContent).toMatch(/♥|♡/);
    expect(document.querySelector(".nyo-sprite")).toHaveStyle({ opacity: "1" });
  });
  it("sometimes uses the dedicated face when the light/dark theme switches", async () => {
    media.desktop = false;
    vi.spyOn(Math, "random").mockReturnValue(0.1); // within the 40% reaction chance
    render(<Nyo sceneKey={0} />);
    loadSprite();
    await act(async () => { images[2].onload(); });
    act(() => { pendingFrame(performance.now()); });
    act(() => { window.dispatchEvent(new Event("theme-change")); pendingFrame(performance.now() + 16); });
    expect(document.querySelector(".nyo-reaction").textContent).toBe("");
    expect(document.querySelector(".nyo-sprite").dataset.art).toBe("actions");
  });
  it.each([0, 900, 2232])("lands on the window floor instead of respawning at scroll position %s", (scrollY) => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(3000);
    vi.stubGlobal("scrollY", scrollY);
    render(<Nyo sceneKey={0} />);
    loadSprite();
    const now = performance.now();
    for (let i = 0; i < 160; i++) act(() => { pendingFrame(now + i * 16); });
    const sprite = document.querySelector(".nyo-sprite");
    expect(sprite.dataset.surface).toBe("floor");
    expect(Number(sprite.dataset.feet) - scrollY).toBe(window.innerHeight - 12);
    expect(sprite.dataset.animation).not.toBe("fall");
    expect(Number(sprite.dataset.standardScale)).toBe(1);
    vi.stubGlobal("scrollY", scrollY + 100);
    act(() => { window.dispatchEvent(new Event("scroll")); pendingFrame(now + 160 * 16); });
    expect(sprite.dataset.surface).toBe("floor");
    expect(Number(sprite.dataset.feet) - window.scrollY).toBe(window.innerHeight - 12);
  });
  it("keeps his feet at the viewport floor between world measurements while scrolling", () => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    render(<Nyo sceneKey={0} />);
    loadSprite();
    const now = performance.now();
    for (let i = 0; i < 160; i++) act(() => { pendingFrame(now + i * 16); });
    const sprite = document.querySelector(".nyo-sprite");
    expect(sprite.dataset.surface).toBe("floor");

    const worldReads = vi.spyOn(document, "querySelector");
    const top = window.scrollY;
    for (const [frame, offset] of [10, 35, 15, 0].entries()) {
      vi.stubGlobal("scrollY", top + offset);
      act(() => { fireEvent.scroll(window); pendingFrame(now + (160 + frame) * 16); });
      expect(sprite.dataset.surface).toBe("floor");
      expect(Number(sprite.dataset.feet) - window.scrollY).toBe(window.innerHeight - 12);
    }
    expect(worldReads.mock.calls.filter(([selector]) => selector === ".tab-panel_list, .error_page")).toHaveLength(1);
  });
  it("requests the core artwork immediately and appears on the first animation frame", () => {
    render(<Nyo sceneKey={0} />);
    expect(images[0].src).toBe(NYO_SHEETS.core.url);
    loadSprite();
    act(() => { pendingFrame(performance.now()); });
    expect(document.querySelector(".nyo-sprite")).toHaveStyle({ opacity: "1" });
  });

  it("retries failed artwork with backoff and renders the successful retry URL", () => {
    render(<Nyo sceneKey={0} />);
    act(() => { images[0].onerror(); vi.advanceTimersByTime(1000); });
    expect(images).toHaveLength(2);
    act(() => { images[1].onerror(); vi.advanceTimersByTime(1999); });
    expect(images).toHaveLength(2);
    act(() => { vi.advanceTimersByTime(1); images[2].onload(); });
    expect(document.querySelector(".nyo-sprite").style.backgroundImage).toContain("?retry=2");
  });

  it("cancels retries on unmount", () => {
    const view = render(<Nyo sceneKey={0} />);
    act(() => { images[0].onerror(); });
    view.unmount();
    act(() => { vi.advanceTimersByTime(60000); window.dispatchEvent(new Event("online")); });
    expect(images).toHaveLength(1);
  });

  it("stays visible on level support and lands in the same column if the next ledge is lower", () => {
    vi.spyOn(Math, 'random').mockReturnValue(.9);
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    const root = document.createElement('main'); root.className = 'tab-panel_list';
    setSection(root, 'portfolio'); document.body.append(root);
    const view = render(<Nyo sceneKey={1} />);
    loadSprite();
    const now = performance.now();
    for (let frame = 0; frame <= 32; frame++) act(() => { pendingFrame(now + frame * 16); });
    const sprite = document.querySelector(".nyo-sprite");
    const x = spriteCenter(sprite);
    expect(Number(sprite.dataset.feet)).toBe(340);

    setSection(root, 'about');
    view.rerender(<Nyo sceneKey={2} />);
    act(() => { pendingFrame(now + 528); });
    expect(document.querySelector(".nyo-sprite")).toBe(sprite);
    expect(sprite.style.opacity).toBe("1");
    expect(sprite.dataset.grounded).toBe("true");
    expect(spriteCenter(sprite)).toBeCloseTo(x, 2);
    expect(Number(sprite.dataset.feet)).toBe(340);
    expect(cancelAnimationFrame).not.toHaveBeenCalled();

    setSection(root, 'blog', 500);
    view.rerender(<Nyo sceneKey={3} />);
    act(() => { pendingFrame(now + 544); });
    expect(sprite.dataset.animation).toBe("fall");
    expect(Number(sprite.dataset.feet)).toBeLessThan(500);
    for (let frame = 35; frame <= 75; frame++) {
      act(() => { pendingFrame(now + frame * 16); });
      expect(sprite.style.opacity).toBe("1");
    }
    expect(sprite.dataset.grounded).toBe("true");
    expect(spriteCenter(sprite)).toBeCloseTo(x, 2);
    expect(Number(sprite.dataset.feet)).toBe(500);
  });

  it.each([false, true])("moves to the Home perch with reduced motion=%s", (reduced) => {
    media.reduced = reduced;
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    const root = document.createElement('main'); root.className = 'tab-panel_list';
    setSection(root, 'portfolio'); document.body.append(root);
    const view = render(<Nyo sceneKey={1} />);
    loadSprite();
    const now = performance.now();
    act(() => { pendingFrame(now); });
    const sprite = document.querySelector(".nyo-sprite");
    const oldX = spriteCenter(sprite);
    root.innerHTML = '<section class="home"><picture class="bg main-img-mobile"></picture></section>';
    const portrait = root.querySelector('picture');
    portrait.getBoundingClientRect = () => ({ left: 40, right: 440, top: 40, bottom: 540, width: 400, height: 500 });
    portrait.getClientRects = () => [portrait.getBoundingClientRect()];
    const perchX = 440 - NYO_SIZE.width / 2 - 16;

    view.rerender(<Nyo sceneKey={0} />);
    act(() => { pendingFrame(now + 16); });
    expect(sprite.style.opacity).toBe("1");
    expect(spriteCenter(sprite)).toBeCloseTo(reduced ? perchX : oldX, 1);
    if (!reduced) {
      act(() => { pendingFrame(now + 516); });
      expect(spriteCenter(sprite)).toBeGreaterThan(oldX);
      expect(spriteCenter(sprite)).toBeLessThan(perchX);
      for (let frame = 1; frame <= 42; frame++) act(() => { pendingFrame(now + 516 + frame * 16); });
      expect(spriteCenter(sprite)).toBeCloseTo(perchX, 1);
    }
    expect(Number(sprite.dataset.feet)).toBe(540);
  });

  it("preserves spent energy through section changes instead of creating a fresh pet", () => {
    vi.spyOn(Math, "random").mockReturnValue(.9);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    const view = render(<Nyo sceneKey={0} />);
    loadSprite();
    const now = performance.now(), sprite = document.querySelector(".nyo-sprite");
    for (let i = 0; i < 180; i++) act(() => { pendingFrame(now + i * 100); });
    const before = Number(sprite.dataset.energy);
    expect(before).toBeLessThan(89);
    view.rerender(<Nyo sceneKey={4} />);
    act(() => { pendingFrame(now + 18000); });
    act(() => { pendingFrame(now + 18220); });
    expect(Math.abs(Number(sprite.dataset.energy) - before)).toBeLessThan(.2);
    expect(sprite.dataset.standardScale).toBe("1");
    expect(sprite.dataset.intention).toBe("");
    expect(sprite.dataset.grounded).toBe("true");
  });

  it.each(["input", "textarea", "select"])("stays visible while a %s is focused", (tag) => {
    render(<Nyo sceneKey={0} />);
    loadSprite();
    const input = document.createElement(tag);
    document.body.appendChild(input);
    input.focus();
    act(() => { pendingFrame(performance.now()); });
    expect(document.querySelector(".nyo-sprite")).toHaveStyle({ opacity: "1" });
    input.remove();
  });

  it("returns inside the viewport on the first frame after a large scroll", () => {
    render(<Nyo sceneKey={0} />);
    loadSprite();
    act(() => { pendingFrame(performance.now()); });
    vi.stubGlobal("scrollY", 1500);
    act(() => { window.dispatchEvent(new Event("scroll")); pendingFrame(performance.now() + 16); });
    const feet = Number(document.querySelector(".nyo-sprite").dataset.feet);
    expect(feet).toBeGreaterThan(1500);
    expect(feet).toBeLessThan(1500 + window.innerHeight);
  });
  it("loads and displays on mobile without a visibility toggle", () => {
    media.desktop = false;
    render(<Nyo sceneKey={0} />);
    loadSprite();
    act(() => { pendingFrame(performance.now() + 2000); });
    expect(document.querySelector(".nyo-sprite")).toHaveStyle({ opacity: "1" });
    expect(screen.queryByRole("button", { name: /Show Nyo|Hide Nyo/ })).not.toBeInTheDocument();
  });

  it.each([false, true])("anchors the mobile Home layout to its portrait with desktop pointer %s", (desktopPointer) => {
    media.desktop = desktopPointer;
    const root = document.createElement("main"); root.className = "tab-panel_list";
    root.innerHTML = '<section class="home"><img class="main-img-mobile" alt=""></section>';
    const portrait = root.querySelector("img");
    portrait.getClientRects = () => [portrait.getBoundingClientRect()];
    portrait.getBoundingClientRect = () => ({ right: 280, bottom: 220 - window.scrollY });
    document.body.appendChild(root);
    render(<Nyo sceneKey={0} />);
    loadSprite();
    const now = performance.now();
    act(() => { pendingFrame(now); });
    const sprite = document.querySelector(".nyo-sprite");
    expect(Number(sprite.dataset.feet)).toBe(220);
    expect(Number(sprite.dataset.standardScale)).toBe(1);
    expect(sprite).toHaveStyle({ opacity: "1" });

    vi.stubGlobal("scrollY", 400);
    act(() => { window.dispatchEvent(new Event("scroll")); pendingFrame(now + 600); });
    expect(Number(sprite.dataset.feet)).toBe(220);
    expect(sprite).toHaveStyle({ opacity: "0" });
    expect(screen.getByRole("button", { name: "Pet Nyo" })).toHaveAttribute("tabindex", "-1");
    root.remove();
  });

  it("ignores an old hidden preference and cleans up on unmount", () => {
    localStorage.setItem("portfolio-nyo-visible", "false");
    const view = render(<Nyo sceneKey={0} />);
    loadSprite();
    expect(document.querySelector(".nyo-sprite")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Show Nyo|Hide Nyo/ })).not.toBeInTheDocument();
    view.unmount();
    expect(document.querySelector(".nyo-sprite")).not.toBeInTheDocument();
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });

  it("keeps mobile Nyo above Work content and scrolls the perch away with its heading", () => {
    media.desktop = false;
    const root = document.createElement("main"); root.className = "tab-panel_list";
    root.innerHTML = '<section class="portfolio"><div class="title-section"><h1></h1></div></section>';
    const heading = root.querySelector("h1");
    heading.getBoundingClientRect = () => ({ left: 15, top: 80 - window.scrollY });
    heading.getClientRects = () => [heading.getBoundingClientRect()];
    document.body.appendChild(root);
    render(<Nyo sceneKey={1} />);
    loadSprite();
    const now = performance.now();
    act(() => { pendingFrame(now); });
    const sprite = document.querySelector(".nyo-sprite");
    expect(Number(sprite.dataset.feet)).toBe(80);
    expect(Number(sprite.dataset.standardScale)).toBe(1);
    act(() => { pendingFrame(now + 1000); });
    expect(sprite.dataset.animation).toBe("idle");

    vi.stubGlobal("scrollY", 400);
    act(() => { window.dispatchEvent(new Event("scroll")); pendingFrame(now + 1600); });
    expect(sprite).toHaveStyle({ opacity: "0" });
    expect(screen.getByRole("button", { name: "Pet Nyo" })).toHaveAttribute("tabindex", "-1");
    root.remove();
  });

  it("keeps mobile Profile content clear by scrolling away with its heading", () => {
    media.desktop = false;
    const root = document.createElement("main"); root.className = "tab-panel_list";
    root.innerHTML = '<section class="about"><div class="title-section"><h1></h1></div></section>';
    const heading = root.querySelector("h1");
    heading.getBoundingClientRect = () => ({ left: 30, top: 80 - window.scrollY });
    heading.getClientRects = () => [heading.getBoundingClientRect()];
    document.body.appendChild(root);
    render(<Nyo sceneKey={2} />);
    loadSprite();
    const now = performance.now();
    act(() => { pendingFrame(now); });
    const sprite = document.querySelector(".nyo-sprite");
    expect(Number(sprite.dataset.feet)).toBe(80);
    expect(Number(sprite.dataset.standardScale)).toBe(1);
    vi.stubGlobal("scrollY", 500);
    act(() => { window.dispatchEvent(new Event("scroll")); pendingFrame(now + 600); });
    expect(sprite).toHaveStyle({ opacity: "0" });
    expect(screen.getByRole("button", { name: "Pet Nyo" })).toHaveAttribute("tabindex", "-1");
    root.remove();
  });

  it("keeps the pet stationary when reduced motion is requested", () => {
    media.reduced = true;
    render(<Nyo sceneKey={0} />);
    loadSprite();
    act(() => { pendingFrame(performance.now() + 2000); });
    const sprite = document.querySelector(".nyo-sprite");
    const position = sprite.style.transform;
    act(() => { pendingFrame(performance.now() + 12000); });
    expect(sprite.style.transform).toBe(position);
    expect(sprite.style.backgroundPosition).toBe(`${frameMetrics({sheet:"core",row:0,frame:0}).backgroundX}px ${frameMetrics({sheet:"core",row:0,frame:0}).backgroundY}px`);
  });

  it("plays a complete body reaction on a mobile heading perch", async () => {
    media.desktop = false;
    const root = document.createElement("main"); root.className = "tab-panel_list";
    root.innerHTML = '<section class="portfolio"><div class="title-section"><h1></h1></div></section>';
    const heading = root.querySelector("h1");
    heading.getClientRects = () => [{ left: 200, top: 140, width: 400, height: 70 }];
    heading.getBoundingClientRect = () => heading.getClientRects()[0];
    document.body.appendChild(root);
    render(<Nyo sceneKey={1} />);
    loadSprite();
    await act(async () => { images[2].onload(); });
    const now = performance.now();
    act(() => { pendingFrame(now); });
    const sprite = document.querySelector(".nyo-sprite");
    const feet = sprite.dataset.feet;
    fireEvent.click(screen.getByRole("button", { name: "Pet Nyo" }));
    act(() => { pendingFrame(now + 16); });
    expect(sprite.dataset.animation).toBe("pet");
    expect(sprite.dataset.art).toBe("actions");
    expect(sprite.dataset.feet).toBe(feet);
    for (let frame = 1; frame <= 50; frame++) act(() => { pendingFrame(now + 16 + frame * 83); });
    expect(sprite.dataset.animation).toBe("idle");
    expect(sprite.dataset.feet).toBe(feet);
    root.remove();
  });

  it("schedules stationary artwork at twelve updates per second", () => {
    media.desktop = false;
    render(<Nyo sceneKey={0} />);
    loadSprite();
    act(() => { pendingFrame(performance.now()); });
    requestAnimationFrame.mockClear();
    act(() => { vi.advanceTimersByTime(82); });
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(2); });
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
  });

  it('uses display frames for an active gesture and lighter scheduling for its hold', async () => {
    media.desktop = false;
    render(<Nyo sceneKey={0} />); loadSprite();
    await act(async () => { images[2].onload(); });
    const now = performance.now();
    act(() => { pendingFrame(now); });
    fireEvent.click(screen.getByRole('button', { name: 'Pet Nyo' }));
    requestAnimationFrame.mockClear();
    act(() => { pendingFrame(now + 16); });
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
    act(() => { pendingFrame(now + 112); });
    const sprite = document.querySelector('.nyo-sprite'), next = frameMetrics({ sheet: 'actions', row: 6, frame: 1 });
    expect(sprite.style.backgroundPosition).toBe(`${next.backgroundX}px ${next.backgroundY}px`);
    requestAnimationFrame.mockClear();
    act(() => { pendingFrame(now + 208); });
    const hold = frameMetrics({ sheet: 'actions', row: 6, frame: 2 });
    expect(sprite.style.backgroundPosition).toBe(`${hold.backgroundX}px ${hold.backgroundY}px`);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(84); });
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
  });

  it("sleeps between events with reduced motion and wakes for a reaction", () => {
    media.reduced = true;
    render(<Nyo sceneKey={0} />);
    loadSprite();
    act(() => { pendingFrame(performance.now()); });
    requestAnimationFrame.mockClear();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pet Nyo" }));
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
    act(() => { pendingFrame(performance.now()); });
    expect(document.querySelector(".nyo-reaction").textContent).toMatch(/♥|♡/);
    expect(document.querySelector(".nyo-sprite").style.backgroundPosition).toBe(`${frameMetrics({sheet:"core",row:0,frame:0}).backgroundX}px ${frameMetrics({sheet:"core",row:0,frame:0}).backgroundY}px`);
  });

  it("cancels pending idle work while hidden and resumes without advancing through time away", () => {
    media.desktop = false;
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    render(<Nyo sceneKey={0} />);
    loadSprite();
    act(() => { pendingFrame(performance.now()); });
    const sprite = document.querySelector(".nyo-sprite");
    const energy = sprite.dataset.energy;
    const pose = sprite.style.backgroundPosition;
    hidden.mockReturnValue(true);
    fireEvent(document, new Event("visibilitychange"));
    requestAnimationFrame.mockClear();
    act(() => { vi.advanceTimersByTime(60000); });
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    expect(sprite.dataset.energy).toBe(energy);
    hidden.mockReturnValue(false);
    fireEvent(document, new Event("visibilitychange"));
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
    act(() => { pendingFrame(performance.now()); });
    expect(sprite.dataset.energy).toBe(energy);
    expect(sprite.style.backgroundPosition).toBe(pose);
  });

  it.each([
    ["transition", "transitionrun", "transitionend", { propertyName: "transform" }],
    ["animation", "animationstart", "animationend", { animationName: "page-rise" }],
    ["cancelled animation", "animationstart", "animationcancel", { animationName: "page-rise" }],
  ])("tracks a heading during its entrance %s and caches the settled perch", (_, start, end, details) => {
    media.desktop = false;
    const root = document.createElement("main"); root.className = "tab-panel_list";
    root.innerHTML = '<section class="portfolio"><div class="title-section"><h1></h1></div></section>';
    const heading = root.querySelector("h1");
    const bounds = { left: 200, top: 140, width: 400, height: 70 };
    heading.getClientRects = () => [bounds];
    heading.getBoundingClientRect = () => bounds;
    document.body.appendChild(root);
    render(<Nyo sceneKey={1} />);
    loadSprite();
    const now = performance.now();
    act(() => { pendingFrame(now); });
    const sprite = document.querySelector(".nyo-sprite");
    const title = heading.parentElement;
    const motion = (type) => Object.assign(new Event(type, { bubbles: true }), details);
    fireEvent(title, motion(start));
    bounds.top = 160;
    act(() => { pendingFrame(now + 16); });
    expect(Number(sprite.dataset.feet)).toBe(160);
    bounds.top = 165;
    act(() => { pendingFrame(now + 32); });
    expect(Number(sprite.dataset.feet)).toBe(165);
    bounds.top = 180;
    act(() => { pendingFrame(now + 100); });
    expect(Number(sprite.dataset.feet)).toBe(180);
    bounds.top = 200;
    act(() => { pendingFrame(now + 200); });
    expect(Number(sprite.dataset.feet)).toBe(200);
    fireEvent(title, motion(end));
    act(() => { pendingFrame(now + 220); });
    bounds.top = 300;
    act(() => { pendingFrame(now + 1200); });
    expect(Number(sprite.dataset.feet)).toBe(200);
    root.remove();
  });

  it("settles a roaming pet behind a dialog and resumes exploring after it closes", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    render(<Nyo sceneKey={0} />);
    loadSprite();
    const now = performance.now();
    for (let frame = 0; frame < 220; frame++) act(() => { pendingFrame(now + frame * 16); });
    const sprite = document.querySelector(".nyo-sprite");
    expect(sprite.dataset.animation).toBe("walk");
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.getClientRects = () => [{ left: 0, top: 0, width: 1000, height: 768 }];
    await act(async () => { document.body.appendChild(dialog); });
    act(() => { pendingFrame(now + 220 * 16); });
    const center = () => Number(sprite.style.transform.match(/translate3d\(([-.\d]+)px/)[1]) + parseFloat(sprite.style.transformOrigin);
    const position = center();
    for (let frame = 221; frame < 260; frame++) act(() => { pendingFrame(now + frame * 16); });
    expect(sprite.dataset.animation).toBe("idle");
    expect(center()).toBeCloseTo(position, 1);
    expect(sprite.dataset.behindDialog).toBe("true");
    await act(async () => { dialog.remove(); });
    for (let frame = 260; frame < 340; frame++) act(() => { pendingFrame(now + frame * 16); });
    expect(sprite.dataset.animation).toBe("walk");
    expect(sprite.dataset.behindDialog).toBe("false");
  });

  it("keeps the pet in place behind a dialog without changing his behavior", async () => {
    media.reduced = true;
    render(<Nyo sceneKey={0} />);
    loadSprite();
    act(() => { pendingFrame(performance.now() + 2000); });
    const sprite = document.querySelector(".nyo-sprite");
    const reaction = document.querySelector(".nyo-reaction");
    const hitbox = screen.getByRole("button", { name: "Pet Nyo" });
    const position = sprite.style.transform;
    const animation = sprite.dataset.animation;
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.getClientRects = () => [{ left: 0, top: 0, width: 1000, height: 768 }];
    await act(async () => { document.body.appendChild(dialog); });
    act(() => { pendingFrame(performance.now() + 3000); });
    expect(sprite).toHaveStyle({ opacity: "1", zIndex: "98" });
    expect(sprite.style.transform).toBe(position);
    expect(sprite.dataset.animation).toBe(animation);
    expect(sprite.dataset.behindDialog).toBe("true");
    expect(reaction).toHaveStyle({ zIndex: "98" });
    expect(hitbox).toHaveStyle({ zIndex: "98", pointerEvents: "none" });
    expect(hitbox).toHaveAttribute("tabindex", "-1");
    await act(async () => { dialog.remove(); });
    act(() => { pendingFrame(performance.now() + 3016); });
    expect(sprite.dataset.behindDialog).toBe("false");
    expect(sprite.style.zIndex).toBe("");
    expect(reaction.style.zIndex).toBe("");
    expect(hitbox.style.zIndex).toBe("");
  });
});

function mousePointer(type, target, x, y, pointerType = "mouse") {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y });
  Object.defineProperties(event, { pointerId: { value: 7 }, pointerType: { value: pointerType } });
  fireEvent(target, event);
}

async function draggablePet(width = 1000) {
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(width);
  const view = render(<Nyo sceneKey={0} />);
  loadSprite();
  const carried = images.find((image) => image.src === NYO_SHEETS.special.url);
  if (carried) await act(async () => { carried.onload(); });
  const now = performance.now();
  act(() => { pendingFrame(now); });
  const button = screen.getByRole("button", { name: "Pet Nyo" });
  button.setPointerCapture = vi.fn();
  button.hasPointerCapture = vi.fn(() => true);
  button.releasePointerCapture = vi.fn();
  return { view, button, sprite: document.querySelector(".nyo-sprite"), now };
}

describe("Nyo desktop carrying", () => {
  it.each([
    ...[120, 500, 900, 950].flatMap(x => [0, 800].map(scrollY => ({ x, moveX: x, scrollY, releaseY: 450 }))),
    { x: 500, moveX: 900, scrollY: 0, releaseY: 450 },
    { x: 950, moveX: 950, scrollY: 0, releaseY: 220 },
  ])(
    'lands on the project card at release ($x,$releaseY) from x=$moveX after scrolling $scrollY px', async ({ x, moveX, scrollY, releaseY }) => {
      vi.stubGlobal('scrollY', scrollY);
      const root = document.createElement('main'); root.className = 'tab-panel_list'; root.innerHTML = '<section class="portfolio"></section>'; document.body.append(root);
      for (const left of [80, 400, 760]) {
        const card = document.createElement('a'); card.className = 'project-item'; card.href = '/work/example';
        card.getBoundingClientRect = () => ({ left, right: left + 216, top: 350, bottom: 580, width: 216, height: 230 });
        card.getClientRects = () => [card.getBoundingClientRect()]; root.firstChild.append(card);
      }
      const { button, sprite, now } = await draggablePet();
      mousePointer('pointerdown', button, 100, 150);
      mousePointer('pointermove', button, moveX, releaseY);
      act(() => { pendingFrame(now + 16); });
      mousePointer('pointerup', button, x, releaseY);
      act(() => { pendingFrame(now + 32); });
      for (let frame = 3; frame < 80; frame++) act(() => { pendingFrame(now + frame * 16); });
      expect(sprite.dataset.surface).not.toBe(''); expect(sprite.dataset.surface).not.toBe('floor');
      expect(Number(sprite.dataset.feet)).toBe(350 + scrollY);
      const center = Number(sprite.style.transform.match(/translate3d\(([-.\d]+)px/)[1]) + parseFloat(sprite.style.transformOrigin);
      expect(center).toBeCloseTo(x, 1);
    },
  );

  it('places Nyo on a category tab without activating it', async () => {
    const root = document.createElement('main'); root.className = 'tab-panel_list';
    const tab = document.createElement('button'); tab.setAttribute('role', 'tab'); tab.setAttribute('data-nyo-platform', '');
    tab.getBoundingClientRect = () => ({ left: 100, right: 220, top: 200, bottom: 230, width: 120, height: 30 });
    tab.getClientRects = () => [tab.getBoundingClientRect()]; root.append(tab); document.body.append(root);
    const select = vi.fn(); tab.addEventListener('click', select);
    const { button, sprite, now } = await draggablePet();
    mousePointer('pointerdown', button, 100, 150);
    mousePointer('pointermove', button, 150, 215);
    act(() => { pendingFrame(now + 16); });
    mousePointer('pointerup', button, 150, 215);
    fireEvent.click(button, { detail: 1 });
    act(() => { pendingFrame(now + 32); });
    expect(Number(sprite.dataset.feet)).toBe(200);
    expect(sprite.dataset.surface).not.toBe('floor');
    expect(select).not.toHaveBeenCalled();
  });

  it('drops through an actual card gap without moving sideways', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(.9);
    const root = document.createElement('main'); root.className = 'tab-panel_list';
    for (const left of [100, 600]) {
      const card = document.createElement('a'); card.className = 'project-item'; card.href = '/work/example';
      card.getBoundingClientRect = () => ({ left, right: left + 200, top: 250, bottom: 550, width: 200, height: 300 });
      card.getClientRects = () => [card.getBoundingClientRect()]; root.append(card);
    }
    document.body.append(root);
    const { button, sprite, now } = await draggablePet();
    mousePointer('pointerdown', button, 100, 150);
    mousePointer('pointermove', button, 450, 400);
    act(() => { pendingFrame(now + 16); });
    mousePointer('pointerup', button, 450, 400);
    for (let frame = 2; frame < 130; frame++) act(() => { pendingFrame(now + frame * 16); });
    expect(sprite.dataset.surface).toBe('floor');
    const center = Number(sprite.style.transform.match(/translate3d\(([-.\d]+)px/)[1]) + parseFloat(sprite.style.transformOrigin);
    expect(center).toBeCloseTo(450, 1);
  });

  it('preserves standing body dimensions when grabbed, allowing the tail below the paws', async () => {
    const { button, sprite, now } = await draggablePet();
    mousePointer('pointerdown', button, 100, 150);
    mousePointer('pointermove', button, 300, 250);
    act(() => { pendingFrame(now + 16); });
    expect(sprite.dataset.animation).toBe('carried');
    const scale = Number(sprite.style.transform.match(/scale\(([-.\d]+),/)[1]);
    const carried = frameMetrics({ sheet: 'special', row: 2, frame: 0 });
    const neutral = frameMetrics({ sheet: 'core', row: 0, frame: 0 });
    expect(carried.sole * scale).toBeGreaterThanOrEqual(neutral.sole * neutral.scale * .96);
    expect(parseFloat(sprite.style.width) * scale).toBeGreaterThanOrEqual(neutral.width * neutral.scale * .98);
    expect(parseFloat(sprite.style.height) * scale).toBeGreaterThan(NYO_SIZE.height);
    expect(sprite.style.backgroundPosition).toBe(`${carried.backgroundX}px ${carried.backgroundY}px`);
  });

  it("keeps a short click as a pet reaction and waits for the drag threshold", async () => {
    const { button, sprite, now: started } = await draggablePet();
    for (let i = 1; i <= 80; i++) act(() => { pendingFrame(started + i * 16); });
    const now = started + 1280;
    mousePointer("pointerdown", button, 100, 150);
    mousePointer("pointermove", button, 103, 151);
    act(() => { pendingFrame(now + 16); });
    expect(sprite.dataset.animation).not.toBe("carried");
    mousePointer("pointerup", button, 103, 151);
    fireEvent.click(button, { detail: 1 });
    act(() => { pendingFrame(now + 32); });
    expect(document.querySelector(".nyo-reaction").textContent).toMatch(/♥|♡/);
    expect(button.setPointerCapture).toHaveBeenCalledWith(7);
    expect(button.releasePointerCapture).toHaveBeenCalledWith(7);
  });

  it("follows the captured pointer, suppresses the release click, and rests after landing", async () => {
    vi.spyOn(Math, "random").mockReturnValue(.9);
    const { button, sprite, now } = await draggablePet();
    mousePointer("pointerdown", button, 100, 150);
    mousePointer("pointermove", document.body, 300, 250);
    act(() => { pendingFrame(now + 16); });
    expect(sprite.dataset.animation).toBe("carried");
    expect(sprite.style.backgroundImage).toContain(NYO_SHEETS.special.url);
    expect(document.documentElement).toHaveClass("has-nyo-drag");
    mousePointer("pointermove", document.body, 350, 300);
    // The last movement can arrive between animation frames and pointer-up.
    mousePointer("pointerup", button, 350, 300);
    fireEvent.click(button, { detail: 1 });
    act(() => { pendingFrame(now + 32); });
    expect(document.documentElement).not.toHaveClass("has-nyo-drag");
    expect(sprite.dataset.animation).toBe("fall");
    expect(Number(sprite.dataset.feet)).toBeGreaterThan(300);
    expect(sprite.dataset.standardScale).toBe("1");
    const releasedCenter = Number(sprite.style.transform.match(/translate3d\(([-.\d]+)px/)[1]) + parseFloat(sprite.style.transformOrigin);
    expect(releasedCenter).toBeCloseTo(350, 1);
    for (let i = 3; i < 160; i++) act(() => { pendingFrame(now + i * 16); });
    expect(sprite.dataset.surface).toBe("floor");
    const position = sprite.style.transform;
    for (let i = 160; i < 450; i++) act(() => { pendingFrame(now + i * 16); });
    expect(sprite.style.transform).toBe(position);
    expect(document.querySelector(".nyo-reaction").textContent).toBe("");
    for (let i = 450; i < 1200; i++) act(() => { pendingFrame(now + i * 16); });
    expect(sprite.style.transform).not.toBe(position);
  });

  it.each(["pointercancel", "lostpointercapture", "blur", "resize"])("cleans up when %s interrupts carrying", async (type) => {
    const { button, sprite, now } = await draggablePet();
    mousePointer("pointerdown", button, 100, 150);
    mousePointer("pointermove", button, 300, 250);
    act(() => { pendingFrame(now + 16); });
    if (type === "blur" || type === "resize") fireEvent(window, new Event(type));
    else mousePointer(type, button, 300, 250);
    act(() => { pendingFrame(now + 32); });
    expect(document.documentElement).not.toHaveClass("has-nyo-drag");
    expect(sprite.dataset.animation).not.toBe("carried");
  });

  it("cancels carrying when a dialog opens or the scene changes", async () => {
    const { view, button, sprite, now } = await draggablePet();
    mousePointer("pointerdown", button, 100, 150);
    mousePointer("pointermove", button, 300, 250);
    act(() => { pendingFrame(now + 16); });
    const dialog = document.createElement("div"); dialog.setAttribute("role", "dialog");
    dialog.getClientRects = () => [{ width: 400, height: 400 }];
    await act(async () => { document.body.appendChild(dialog); });
    act(() => { pendingFrame(now + 32); });
    expect(document.documentElement).not.toHaveClass("has-nyo-drag");
    expect(sprite.style.zIndex).toBe("98");
    expect(button.style.pointerEvents).toBe("none");
    await act(async () => { dialog.remove(); });
    act(() => { pendingFrame(now + 48); });
    mousePointer("pointerdown", button, 300, 250);
    mousePointer("pointermove", button, 400, 300);
    act(() => { pendingFrame(now + 64); });
    expect(sprite.dataset.animation).toBe("carried");
    view.rerender(<Nyo sceneKey={1} />);
    act(() => { pendingFrame(now + 80); });
    expect(document.documentElement).not.toHaveClass("has-nyo-drag");
    expect(sprite.dataset.animation).not.toBe("carried");
    expect(sprite.style.opacity).toBe("1");
  });

  it("waits for the carried image to decode before changing the pose", async () => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    render(<Nyo sceneKey={0} />);
    loadSprite();
    const now = performance.now();
    act(() => { pendingFrame(now); });
    const button = screen.getByRole("button", { name: "Pet Nyo" });
    mousePointer("pointerdown", button, 100, 150);
    mousePointer("pointermove", button, 300, 250);
    act(() => { pendingFrame(now + 16); });
    expect(document.querySelector(".nyo-sprite").dataset.animation).not.toBe("carried");

    const carried = images.find(image => image.src === NYO_SHEETS.special.url);
    const decode = Promise.withResolvers();
    carried.decode = vi.fn(() => decode.promise);
    await act(async () => { carried.onload(); });
    expect(carried.decode).toHaveBeenCalledOnce();
    act(() => { pendingFrame(now + 32); });
    expect(document.querySelector(".nyo-sprite").dataset.animation).not.toBe("carried");

    await act(async () => { decode.resolve(); });
    act(() => { pendingFrame(now + 48); });
    expect(document.querySelector(".nyo-sprite").dataset.animation).toBe("carried");
  });

  it("uses immediate placement and a stationary carried pose with reduced motion", async () => {
    media.reduced = true;
    const { button, sprite, now } = await draggablePet();
    mousePointer("pointerdown", button, 100, 150);
    mousePointer("pointermove", button, 300, 250);
    act(() => { pendingFrame(now + 16); });
    expect(sprite.style.transform).toContain("rotate(0deg)");
    const pose = sprite.style.backgroundPosition;
    for (let frame = 1; frame <= 12; frame++) {
      mousePointer('pointermove', button, 300 + frame, 250);
      act(() => { pendingFrame(now + 16 + frame * 100); });
      expect(sprite.style.backgroundPosition).toBe(pose);
    }
    mousePointer("pointerup", button, 300, 250);
    act(() => { pendingFrame(now + 1232); });
    expect(sprite.dataset.animation).toBe("idle");
    expect(sprite.dataset.surface).toBe("floor");
  });

  it.each([
    { desktop: true, pointerType: "touch" },
    { desktop: false, pointerType: "mouse" },
  ])("does not carry with $pointerType input when desktop=$desktop", async ({ desktop, pointerType }) => {
    media.desktop = desktop;
    const { button, sprite, now } = await draggablePet(desktop ? 1000 : 600);
    mousePointer("pointerdown", button, 100, 150, pointerType);
    mousePointer("pointermove", button, 300, 250, pointerType);
    act(() => { pendingFrame(now + 16); });
    expect(button.setPointerCapture).not.toHaveBeenCalled();
    expect(sprite.dataset.animation).not.toBe("carried");
    expect(document.documentElement).not.toHaveClass("has-nyo-drag");
  });

  it("releases capture and cursor state when unmounted", async () => {
    const { view, button, now } = await draggablePet();
    mousePointer("pointerdown", button, 100, 150);
    mousePointer("pointermove", button, 300, 250);
    act(() => { pendingFrame(now + 16); });
    view.unmount();
    expect(document.documentElement).not.toHaveClass("has-nyo-drag");
    expect(button.releasePointerCapture).toHaveBeenCalledWith(7);
  });
});
