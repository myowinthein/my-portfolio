import { afterEach, describe, expect, it, vi } from "vitest";
import { createWorldReader } from "./world";

const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
function surface(parent, tag, attributes, bounds) {
  const element = document.createElement(tag);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  element.getBoundingClientRect = () => bounds;
  element.getClientRects = () => bounds ? [bounds] : [];
  parent.appendChild(element);
  return element;
}
function setup() {
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
  const root = document.createElement("main");
  root.className = "tab-panel_list";
  document.body.appendChild(root);
  return root;
}
afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("Nyo rendered surfaces", () => {
  it('uses full project-card borders and the right side of the viewport for manual drops', () => {
    const root = setup();
    const card = surface(root, 'a', { class: 'project-item', href: '/work/example' }, rect(760, 250, 216, 300));
    surface(card, 'div', { class: 'tab-content' }, rect(760, 250, 216, 180));
    const world = createWorldReader()({ freePlacement: true });
    expect(world.platforms).toContainEqual(expect.objectContaining({ left: 760, right: 976, top: 250 }));
    expect(world.dropZones).toContainEqual(expect.objectContaining({ left: 760, right: 976, top: 250, bottom: 550 }));
    expect(world.xBounds).toEqual({ left: 50, right: 950 });
  });
  it('tracks a nested transformed text surface without rediscovering unrelated geometry', () => {
    const root = setup();
    const p = document.createElement('p'), span = document.createElement('span');
    span.textContent = 'Ride this text'; p.append(span); root.append(p);
    const bounds = rect(100, 300, 200, 30);
    for (const element of [p, span]) element.getClientRects = () => [bounds];
    vi.spyOn(document, 'createRange').mockImplementation(() => ({ selectNodeContents() {}, getClientRects: () => [bounds] }));
    const unrelated = surface(root, 'div', { 'data-nyo-platform': '' }, rect(100, 500, 300, 20));
    const measureUnrelated = vi.spyOn(unrelated, 'getBoundingClientRect');
    const read = createWorldReader(), world = read();
    const id = world.platforms.find(p => p.top === 300).id;
    measureUnrelated.mockClear();
    bounds.top = 290; bounds.bottom = 320;
    expect(read.trackMotion(id, new Set([span]))).toMatchObject({ top: 290, moving: true });
    expect(measureUnrelated).not.toHaveBeenCalled();
    expect(read.trackMotion(id, new Set())).toBeNull();
    expect(read.trackMotion(id, new Set(), true)).toMatchObject({ top: 290, moving: false });
    span.remove();
    expect(read.trackMotion(id, new Set([span]), true)).toBeNull();
  });

  it('retains the occupied surface when an overlapping surface would deduplicate it', () => {
    const root = setup();
    const first = surface(root, 'div', { 'data-nyo-platform': '' }, rect(100, 300, 300, 20));
    const bounds = rect(200, 400, 100, 20);
    surface(root, 'div', { 'data-nyo-platform': '' }, bounds);
    const read = createWorldReader(), world = read();
    const id = world.platforms.find(p => p.top === 400).id;
    bounds.top = 300; bounds.bottom = 320;
    expect(read({ standingOn: id }).platforms).toContainEqual(expect.objectContaining({ id, top: 300 }));
    first.remove();
  });
  it.each(['visibility: hidden', 'display: none', 'aria-hidden', 'hidden'])(
    'ignores %s content across explicit, solid and text surfaces', (hidden) => {
      const root = setup();
      const parent = document.createElement('section'); root.append(parent);
      if (hidden === 'aria-hidden') parent.setAttribute('aria-hidden', 'true');
      else if (hidden === 'hidden') parent.hidden = true;
      else parent.style.cssText = hidden;
      const text = surface(parent, 'h3', {}, rect(100, 300, 200, 40)); text.textContent = 'Hidden text';
      surface(parent, 'div', { 'data-nyo-solid': '' }, rect(100, 400, 200, 100));
      surface(parent, 'div', { 'data-nyo-platform': '' }, rect(100, 550, 200, 30));
      // A display:none ancestor normally produces no child rectangles. Give
      // the mocked surfaces their own display style to exercise that guard.
      if (hidden === 'display: none') for (const element of parent.children) element.style.display = 'none';
      vi.spyOn(document, 'createRange').mockReturnValue({ selectNodeContents() {}, getClientRects: () => [rect(100, 300, 200, 40)] });
      const world = createWorldReader()();
      expect(world.platforms.map(p => p.id)).toEqual(['floor']);
      expect(world.walls).toEqual([]);
    },
  );
  it("keeps the Home world in the portrait column and restores the full width in other sections", () => {
    const root = setup();
    const home = document.createElement("section"); home.className = "home"; root.appendChild(home);
    surface(home, "div", { class: "bg" }, rect(40, 40, 320, 600));
    surface(home, "span", { class: "credential-item" }, rect(550, 300, 100, 30));
    const read = createWorldReader();
    const world = read();

    expect(world.width).toBe(360);
    expect(world.platforms.map((platform) => platform.id)).toEqual(["floor"]);
    expect(world.homePortrait).toEqual({ right: 360, bottom: 640, mobile: false });

    expect(read({ freePlacement: true }).width).toBe(1000);
    expect(read({ freePlacement: true }).homePortrait).toBeNull();

    home.remove();
    expect(read().width).toBe(1000);
    expect(read().homePortrait).toBeNull();
  });

  it("uses Work and Contact heading perches only when the mobile layout requests them", () => {
    const root = setup();
    const read = createWorldReader();
    for (const className of ["portfolio", "contact"]) {
      root.innerHTML = `<section class="${className}"><div class="title-section"></div></section>`;
      const title = root.querySelector(".title-section");
      const heading = surface(title, "h1", {}, rect(60, 140, 260, 40));
      expect(read().headingPerch).toBeNull();
      expect(read({ includeHeadingPerch: true }).headingPerch).toEqual({ left: 60, top: 140 });
      expect(read({ includeHeadingPerch: true, freePlacement: true }).headingPerch).toBeNull();
      heading.getClientRects = () => [];
      expect(read({ includeHeadingPerch: true }).headingPerch).toBeNull();
    }
  });

  it("uses the Profile heading only when its mobile perch is requested", () => {
    const root = setup();
    root.innerHTML = '<section class="about"><div class="title-section"></div></section>';
    surface(root.querySelector(".title-section"), "h1", {}, rect(30, 80, 260, 40));
    const read = createWorldReader();
    expect(read().headingPerch).toBeNull();
    expect(read({ includeHeadingPerch: true }).headingPerch).toEqual({ left: 30, top: 80 });
    expect(read().headingPerch).toBeNull();
  });

  it("anchors a centered heading to its first rendered text instead of its wide box", () => {
    const root = setup();
    root.innerHTML = '<section class="portfolio"><div class="title-section"></div></section>';
    const heading = surface(root.querySelector(".title-section"), "h1", {}, rect(40, 140, 920, 70));
    heading.textContent = "Selected projects";
    vi.spyOn(document, "createRange").mockReturnValue({
      selectNodeContents: vi.fn(),
      getClientRects: () => [rect(280, 150, 440, 60)],
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      measureText: () => ({ fontBoundingBoxAscent: 50, actualBoundingBoxAscent: 40 }),
    });
    expect(createWorldReader()({ includeHeadingPerch: true }).headingPerch).toEqual({ left: 280, top: 160 });
  });

  it.each(['portfolio', 'about', 'blog', 'contact'])("excludes %s page-title text and decoration from roaming surfaces", (className) => {
    const root = setup();
    root.innerHTML = `<section class="${className}"><div class="title-section"></div></section>`;
    const title = root.querySelector('.title-section');
    surface(title, 'h1', {}, rect(200, 130, 600, 60)).textContent = 'Page title';
    surface(title, 'span', { 'aria-hidden': 'true' }, rect(120, 100, 780, 100)).textContent = 'BACKGROUND';
    const content = surface(root, 'h3', {}, rect(100, 330, 250, 30)); content.textContent = 'Real content';
    surface(content, 'span', { 'aria-hidden': 'true' }, rect(100, 270, 200, 40)).textContent = 'Nested decoration';
    surface(root, 'span', { 'aria-hidden': 'true' }, rect(100, 240, 200, 40)).textContent = 'Decoration';
    vi.spyOn(document, 'createRange').mockImplementation(() => {
      let selected;
      return { selectNodeContents: node => { selected = node; }, getClientRects: () => [selected.parentElement.getBoundingClientRect()] };
    });
    const world = createWorldReader()();
    expect(world.headingPerch).toBeNull();
    expect(world.platforms.filter(p => p.id !== 'floor')).toEqual([expect.objectContaining({ top: 330, left: 100, right: 350 })]);
  });

  it("pins the floor to the window bottom at every scroll position and height", () => {
    setup();
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(3000);
    vi.stubGlobal("innerHeight", 720);
    const read = createWorldReader();
    for (const scrollY of [0, 900, 2280]) {
      vi.stubGlobal("scrollY", scrollY);
      expect(read().platforms.find((p) => p.id === "floor").top - scrollY).toBe(708);
      expect(read().ceiling - scrollY).toBe(4);
      expect(read().platforms.some((p) => p.id === "ceiling")).toBe(false);
    }
    vi.stubGlobal("innerHeight", 600);
    expect(read().platforms.find((p) => p.id === "floor").top - window.scrollY).toBe(588);
  });
  it("distinguishes walkable tops from climbable components and skips hidden ones", () => {
    const root = setup();
    surface(root, "div", { "data-nyo-platform": "" }, rect(100, 200, 250, 40));
    surface(root, "div", { "data-nyo-solid": "" }, rect(400, 300, 250, 180));
    surface(root, "div", { "data-nyo-solid": "" }, null);
    const world = createWorldReader()();
    expect(world.platforms).toHaveLength(3);
    expect(world.walls).toHaveLength(1);
    expect(world.walls[0]).toMatchObject({ left: 400, right: 650, top: 300, bottom: 480 });
  });
  it("allows explicitly marked category tabs to be landing surfaces", () => {
    const root = setup();
    const category = surface(root, "li", { role: "tab", "data-nyo-platform": "" }, rect(100, 200, 120, 28));
    category.textContent = "Education";
    const ordinaryTab = surface(root, "li", { role: "tab" }, rect(260, 200, 180, 28));
    ordinaryTab.textContent = "Main navigation";
    const platforms = createWorldReader()().platforms.filter((platform) => platform.id !== "floor");
    expect(platforms).toHaveLength(1);
    expect(platforms[0]).toMatchObject({ left: 100, right: 220, top: 200 });
  });
  it("keeps stable surface IDs and document positions after scrolling", () => {
    const root = setup();
    const bounds = rect(100, 300, 250, 80);
    surface(root, "div", { "data-nyo-solid": "" }, bounds);
    const read = createWorldReader();
    const before = read().platforms[0];
    vi.stubGlobal("scrollY", 100);
    bounds.top -= 100;
    bounds.bottom -= 100;
    expect(read().platforms[0]).toEqual(before);
    root.replaceChildren();
    expect(read().platforms.map((p) => p.id)).toEqual(["floor"]);
  });
  it("measures wrapped text lines separately instead of using the paragraph box", () => {
    const root = setup();
    const paragraph = surface(root, "p", {}, rect(100, 200, 300, 70));
    paragraph.textContent = "A paragraph that wraps onto a second line.";
    vi.spyOn(document, "createRange").mockReturnValue({
      selectNodeContents: vi.fn(),
      getClientRects: () => [rect(100, 200, 300, 20), rect(100, 235, 150, 20)],
    });
    const world = createWorldReader()();
    expect(world.platforms.slice(0, 2)).toMatchObject([
      { left: 100, right: 400, top: 200 }, { left: 100, right: 250, top: 235 },
    ]);
    expect(world.walls).toHaveLength(0);
  });
  it("makes secondary headings, list text, and spans walkable while ignoring controls", () => {
    const root = setup();
    const heading = surface(root, "h5", {}, rect(100, 200, 180, 20)); heading.textContent = "Technical Lead";
    const item = surface(root, "li", {}, rect(320, 260, 180, 50)); item.textContent = "System architecture";
    const label = surface(root, "span", {}, rect(540, 320, 160, 20)); label.textContent = "Remote work";
    const linkBounds = rect(320, 285, 150, 20);
    const link = surface(item, "a", { href: "/resume" }, linkBounds);
    const linkedText = surface(link, "span", {}, linkBounds); linkedText.textContent = "View resume";
    let selected;
    vi.spyOn(document, "createRange").mockImplementation(() => ({
      selectNodeContents: (node) => { selected = node; },
      getClientRects: () => [selected.parentElement.getBoundingClientRect()],
    }));
    const platforms = createWorldReader()().platforms.filter((platform) => platform.id !== "floor");
    expect(platforms).toHaveLength(3);
    expect(platforms.map((platform) => platform.top)).toEqual([200, 260, 320]);
  });
});
