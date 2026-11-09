import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CORE_COLS, CORE_ROWS, createPet, EXTRA_COLS, EXTRA_ROWS, footOffset, gazeCell, NYO_HEIGHT, NYO_WIDTH, petCell, stepPet, stepRestingPet } from "../../../utils/nyo";
import { createWorldReader } from "./world";
import { petReaction, requestInterest, startleFromTheme } from "../../../utils/nyo-behavior";
import { CONTROL, dropSurface, safePetHitbox, selectedRange, selectionSurface } from "./interactions";

// Two atlases: "core" (idle/walk/jump/fall/land/wait) is needed the instant
// Nyo can appear at all; "extra" (wave/sad/proud/confused/startled/gaze/climb/
// sleep) only ever shows up after some interaction, so it warms up lazily
// after core, rather than blocking first paint.
const CORE_ASSET = "/assets/nyo/spritesheet-core.webp";
const EXTRA_ASSET = "/assets/nyo/spritesheet-extra.webp";
const CARRIED_ASSET = "/assets/nyo/carried.webp";
const CARRIED_GRIP = { x: 60, y: 40 };
const CARRIED_FEET = 83;
const CARRIED_SCALE = 1.25;
const SLEEP_FOOT_OFFSET = 72;
const CLIMB_ART_SCALE = 1.06;
const RESTING_MODES = ["idle", "wait", "wave", "proud", "sad", "sit", "sleepy", "sleep", "stretch"];
export default function Nyo({ sceneKey, lost = false }) {
  const [loaded, setLoaded] = useState(null);
  const spriteRef = useRef(null);
  const reactionRef = useRef(null);
  const hitboxRef = useRef(null);
  const wakeRef = useRef(() => {});
  const reactRef = useRef(() => {});
  const extraReadyRef = useRef(false);
  const carriedAssetRef = useRef(null);
  const prepareCarryRef = useRef(() => {});
  const sceneRef = useRef(sceneKey);
  useEffect(() => { sceneRef.current = sceneKey; wakeRef.current(); }, [sceneKey]);

  useEffect(() => {
    let disposed = false;
    let stopExtra = () => {};
    let stopCarried = null;
    // Retry a single image URL with exponential backoff, capped at 30s, and
    // resuming immediately when connectivity returns. `decode` waits for the
    // image to finish decoding before calling onReady - core skips this and
    // reports ready the instant it loads, since it must appear fast; extra
    // uses it, since it swaps in later and can afford to avoid a decode flash.
    const loadWithRetry = (url, onReady, { decode = false } = {}) => {
      let image;
      let timer;
      let attempts = 0;
      let complete = false;
      const load = () => {
        if (complete) return;
        window.clearTimeout(timer);
        if (image) { image.onload = null; image.onerror = null; }
        image = new window.Image();
        image.onload = () => {
          complete = true;
          if (!decode) { onReady(image.src); return; }
          const decoded = typeof image.decode === "function" ? image.decode() : Promise.resolve();
          Promise.resolve(decoded).catch(() => {}).finally(() => onReady(image.src));
        };
        image.onerror = () => {
          attempts += 1;
          timer = window.setTimeout(load, Math.min(1000 * 2 ** Math.min(attempts - 1, 5), 30000));
        };
        image.src = attempts ? `${url}?retry=${attempts}` : url;
      };
      load();
      window.addEventListener("online", load);
      return () => {
        complete = true;
        window.clearTimeout(timer);
        if (image) { image.onload = null; image.onerror = null; }
        window.removeEventListener("online", load);
      };
    };
    prepareCarryRef.current = () => {
      stopCarried ??= loadWithRetry(CARRIED_ASSET, (url) => {
        if (!disposed) { carriedAssetRef.current = url; wakeRef.current(); }
      }, { decode: true });
    };
    const stopCore = loadWithRetry(CORE_ASSET, (url) => {
      if (disposed) return;
      setLoaded(url);
      stopExtra = loadWithRetry(EXTRA_ASSET, () => {
        if (!disposed) { extraReadyRef.current = true; wakeRef.current(); }
      }, { decode: true });
      if (window.matchMedia("(min-width: 768px) and (pointer: fine)").matches) prepareCarryRef.current();
    });
    return () => {
      disposed = true;
      stopCore();
      stopExtra();
      stopCarried?.();
      prepareCarryRef.current = () => {};
      extraReadyRef.current = false;
      carriedAssetRef.current = null;
    };
  }, []);

  useEffect(() => {
    const sprite = spriteRef.current;
    if (!loaded || !sprite) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 768px) and (pointer: fine)");
    const readWorld = createWorldReader();
    let world = null;
    let controls = [];
    let pet = null;
    let frameId = null;
    let frameTimer = null;
    let disposed = false;
    let roaming = false;
    let sceneTransitionUntil = 0;
    const movingElements = new Set();
    let lastTime = null;
    let lastMeasure = -Infinity;
    let currentScene = sceneRef.current;
    let pointer = null;
    let dirty = true;
    let lastCell = "";
    let selection = null;
    let selectionExpires = 0;
    let selectionTimer;
    let dragging = false;
    let nextLook = 0;
    let lookUntil = 0;
    let wasQuiet = false;
    let currentDialog = null;
    let displayArtScale = 1;
    let pickup = null;
    let userPlaced = false;
    let dropTarget = null;
    let restUntil = 0;
    let renderScale = 1;
    let suppressClick = false;
    const bubble = reactionRef.current;
    const hitbox = hitboxRef.current;
    const schedule = (delay = 0) => {
      window.clearTimeout(frameTimer);
      frameTimer = null;
      if (disposed || frameId !== null || document.hidden) return;
      if (delay > 0) frameTimer = window.setTimeout(() => { frameTimer = null; schedule(); }, delay);
      else frameId = requestAnimationFrame(tick);
    };
    const measure = () => { dirty = true; schedule(); };
    const reset = () => { finishPickup(true); userPlaced = false; dropTarget = null; restUntil = 0; measure(); pet = null; };
    const viewport = () => ({ top: window.scrollY, bottom: window.scrollY + window.innerHeight });
    const clearPickup = () => {
      const previous = pickup;
      pickup = null;
      document.documentElement.classList.remove("has-nyo-drag");
      if (previous && hitbox.hasPointerCapture?.(previous.pointerId)) hitbox.releasePointerCapture(previous.pointerId);
      return previous;
    };
    const finishPickup = (cancelled = false) => {
      const previous = clearPickup();
      if (!previous) return;
      suppressClick = previous.active || cancelled;
      if (!previous.active || !pet) return;
      world = readWorld({ freePlacement: true });
      controls = [...document.querySelectorAll(CONTROL)];
      pet.x = Math.max(30, Math.min(world.width - 100,
        previous.x + window.scrollX + (NYO_WIDTH / 2 - CARRIED_GRIP.x) * previous.scale));
      pet.y = previous.y + window.scrollY + (CARRIED_FEET - CARRIED_GRIP.y) * previous.scale;
      dropTarget = dropSurface(world, pet.x, pet.y, previous.scale, hitbox, controls);
      if (!dropTarget) {
        Object.assign(pet, previous.origin);
        userPlaced = previous.wasPlaced;
      } else {
        pet.x = dropTarget.x;
        Object.assign(pet, { mode: "fall", time: 0, ground: null, wall: null, target: null,
          intent: null, jumpGoal: null, jumpPoint: null, poseOverride: null, vx: 0, vy: 0 });
        if (reducedMotion.matches || Math.abs(dropTarget.top - pet.y) <= 12) {
          pet.y = dropTarget.top; pet.ground = dropTarget.id;
          pet.mode = reducedMotion.matches ? "idle" : "land";
          pet.wait = 0.8; dropTarget = null; restUntil = pet.clock + 15;
        }
      }
      dirty = true;
      lastCell = "";
      schedule();
    };
    const renderCarried = (dt) => {
      pet.clock += dt;
      pet.x = pickup.x + window.scrollX + (NYO_WIDTH / 2 - CARRIED_GRIP.x) * pickup.scale;
      pet.y = pickup.y + window.scrollY + (CARRIED_FEET - CARRIED_GRIP.y) * pickup.scale;
      pickup.swing *= Math.exp(-dt * 10);
      sprite.style.transformOrigin = `${CARRIED_GRIP.x}px ${CARRIED_GRIP.y}px`;
      sprite.style.transform = `translate3d(${pickup.x - CARRIED_GRIP.x}px, ${pickup.y - CARRIED_GRIP.y}px, 0) rotate(${reducedMotion.matches ? 0 : pickup.swing}deg) scale(${pickup.scale})`;
      sprite.style.backgroundImage = `url("${carriedAssetRef.current}")`;
      sprite.style.backgroundSize = `${NYO_WIDTH}px ${NYO_HEIGHT}px`;
      sprite.style.backgroundPosition = "0px 0px";
      sprite.style.opacity = "1";
      sprite.dataset.animation = "carried";
      sprite.dataset.art = "carried";
      sprite.dataset.feet = pet.y.toFixed(2);
      bubble.style.opacity = "0";
      hitbox.style.transform = "translate3d(0, 0, 0)";
      hitbox.style.width = `${window.innerWidth}px`;
      hitbox.style.height = `${window.innerHeight}px`;
      hitbox.style.pointerEvents = "auto";
      lastCell = "";
      if (!reducedMotion.matches) schedule();
    };
    const tick = (now) => {
      frameId = null;
      if (disposed || document.hidden) { lastTime = null; return; }
      const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const quiet = dragging || Boolean(document.activeElement?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'));
      if (dirty) currentDialog = [...document.querySelectorAll('[role="dialog"], .custom-overlay')].find((element) => {
        const style = getComputedStyle(element);
        return element.getClientRects().length && style.display !== "none" && style.visibility !== "hidden";
      });
      const dialog = currentDialog;
      if (dialog && pickup) finishPickup(true);
      if (currentScene !== sceneRef.current) {
        finishPickup(true);
        userPlaced = false; dropTarget = null; restUntil = 0;
        currentScene = sceneRef.current;
        dirty = true;
        // Fade at the old position before settling into the next section.
        sceneTransitionUntil = reducedMotion.matches ? 0 : now + 180;
        selection = null;
        if (pet) Object.assign(pet, { ground: null, wall: null, target: null, intent: null, mode: "fall", time: 0, vx: 0, vy: 0 });
      }
      if (now < sceneTransitionUntil) {
        sprite.style.opacity = "0";
        bubble.style.opacity = "0";
        hitbox.style.pointerEvents = "none";
        hitbox.tabIndex = -1;
        for (const layer of [sprite, bubble, hitbox]) layer.style.zIndex = dialog ? "98" : "";
        schedule(16);
        return;
      }
      if (pickup?.moved && carriedAssetRef.current && !pickup.active) {
        pickup.active = true;
        userPlaced = true;
        dropTarget = null; restUntil = 0;
        document.documentElement.classList.add("has-nyo-drag");
        dirty = true;
      }
      for (const element of movingElements) {
        if (!element.isConnected) movingElements.delete(element);
      }
      if (dirty || (movingElements.size && now - lastMeasure >= 1000 / 12) || (roaming && now - lastMeasure > 500)) {
        world = readWorld({ includeProfilePerch: !desktop.matches, freePlacement: userPlaced });
        const view = viewport();
        world.platforms = world.platforms.filter((p) => p.id === "floor" || (p.top >= view.top + 95 && p.top < view.bottom - 12));
        world.walls = world.walls.filter((w) => world.platforms.some((p) => p.id === w.id));
        // Re-querying the control list is the expensive part of safePetHitbox;
        // only do it when the world itself is re-measured, not on every frame.
        controls = [...document.querySelectorAll(CONTROL)];
        lastMeasure = now;
        dirty = false;
      }
      if (!pet) pet = createPet(world, viewport());
      if (pickup?.active) { renderCarried(dt); return; }
      roaming = desktop.matches && !reducedMotion.matches && !world.homePortrait?.mobile && !world.headingPerch;
      // Only geometry is retained; selected text is never read or transmitted.
      world.platforms = world.platforms.filter((p) => p.id !== "selection");
      const selected = selectionSurface(selection, pet);
      if (selected && selected.x < world.width - 24 && pet.clock < selectionExpires) {
        world.platforms.push(selected);
        if (pet.intent?.kind === "selection") Object.assign(pet.intent, { x: selected.x, y: selected.y });
      } else if (pet.intent?.kind === "selection") { pet.intent = null; pet.target = null; }
      if (quiet && !wasQuiet && pet.intent?.kind === "chase") { pet.intent = null; pet.target = null; }
      wasQuiet = quiet;
      let cell;
      let x;
      let y;
      let scaleX = 1;
      let scaleY = 1;
      if (roaming || userPlaced) {
        let support = world.platforms.find((surface) => surface.id === pet.ground);
        if (reducedMotion.matches && !support) {
          const landing = dropSurface(world, pet.x, pet.y, renderScale, hitbox, controls);
          if (landing) {
            pet.x = landing.x; pet.y = landing.top; pet.ground = landing.id;
            pet.mode = "idle"; pet.time = 0;
            support = landing;
          } else {
            userPlaced = false; dirty = true; schedule(); return;
          }
        }
        const restingBehindDialog = dialog && support && !["land", "sleep", "sleepy"].includes(pet.mode);
        if (restingBehindDialog || (support && pet.clock < restUntil) || reducedMotion.matches) {
          pet.target = null; pet.intent = null; pet.vx = 0;
          if (["walk", "prepare"].includes(pet.mode)) { pet.mode = "idle"; pet.time = 0; }
          if (support) pet.y = support.top;
          stepRestingPet(pet, dt);
        } else if (!pickup && (document.activeElement !== hitbox || !hitbox.matches(":focus-visible"))) {
          const landing = dropTarget && world.platforms.find((surface) => surface.id === dropTarget.id);
          stepPet(pet, landing ? { ...world, platforms: [landing], walls: [] } : world, dt);
          if (dropTarget && pet.ground) { dropTarget = null; restUntil = pet.clock + 15; }
        } else pet.clock += dt;
        const view = viewport();
        const outside = !Number.isFinite(pet.x) || !Number.isFinite(pet.y) ||
          (world.homePortrait && pet.x > world.width - 50) ||
          pet.y < view.top - NYO_HEIGHT * 2 || pet.y > view.bottom + NYO_HEIGHT * 2;
        // Recovery only: ceiling/floor contacts are handled by physics, not respawning.
        if (outside) {
          const memory = { energy: pet.energy, clock: pet.clock, visited: pet.visited, failed: pet.failed,
            selectionAfter: pet.selectionAfter, chaseAfter: pet.chaseAfter, reactionAfter: pet.reactionAfter };
          pet = { ...createPet(world, view), ...memory };
        }
        cell = petCell(pet);
        if (lost && ["idle", "proud"].includes(pet.mode)) cell = petCell({ ...pet, mode: "wait" });
        if (["idle", "sit", "wait"].includes(pet.mode) && pointer && now < lookUntil && !quiet) {
          const dx = pointer.x + window.scrollX - pet.x;
          const dy = pointer.y + window.scrollY - (pet.y - 55);
          if (Math.hypot(dx, dy) < 450) cell = gazeCell(dx, dy);
        }
        if (pet.mode === "prepare") { scaleX = 1.05; scaleY = 0.92; }
        if (pet.mode === "land") {
          const squash = Math.sin(Math.min(1, pet.time / 0.18) * Math.PI);
          scaleX = 1 + squash * 0.1; scaleY = 1 - squash * 0.12;
        }
        if (pet.mode === "climb" || pet.mode === "hang") scaleX = pet.direction;
        if (["sit", "sleepy"].includes(pet.mode)) scaleY = 0.9;
        x = pet.x - window.scrollX - NYO_WIDTH / 2;
        y = pet.y - window.scrollY - (cell.sheet === "extra" && cell.row === 7 ? SLEEP_FOOT_OFFSET : footOffset(cell.sheet, cell.row, cell.frame));
      } else {
        if (pet.ground !== "perch") {
          Object.assign(pet, { mode: "idle", time: 0, ground: "perch", wall: null, target: null, intent: null, vx: 0, vy: 0 });
        }
        stepRestingPet(pet, dt);
        cell = reducedMotion.matches ? { sheet: "core", row: 0, frame: 0 } : petCell(pet);
        x = desktop.matches ? 16 : 128;
        y = Math.max(16, window.innerHeight - (desktop.matches ? NYO_HEIGHT + 70 : 180));
        if (world.homePortrait) {
          x = world.homePortrait.right - window.scrollX - NYO_WIDTH - 16;
          y = world.homePortrait.bottom - window.scrollY - NYO_HEIGHT;
        }
        if (world.headingPerch) {
          x = world.headingPerch.left - window.scrollX - NYO_WIDTH * (1 - 0.65) / 2;
          y = world.headingPerch.top - window.scrollY - footOffset(cell.sheet, cell.row, cell.frame);
        }
        pet.x = x + window.scrollX + NYO_WIDTH / 2;
        pet.y = y + window.scrollY + footOffset(cell.sheet, cell.row, cell.frame);
      }
      const scale = userPlaced ? renderScale : desktop.matches && !world.homePortrait?.mobile && !world.headingPerch ? 1 : 0.65;
      renderScale = scale;
      // Climbing art is drawn at a slightly different internal scale than the
      // rest of the atlas; walk/idle/wave/etc. all already agree at 1 without
      // a correction, so only climb needs one. Easing avoids a scale pop when
      // the pose changes.
      const targetArtScale = cell.sheet === "extra" && cell.row === 6 ? CLIMB_ART_SCALE : 1;
      const scaleBlend = dt === 0 ? 1 : 1 - Math.exp(-dt * 16);
      displayArtScale += (targetArtScale - displayArtScale) * scaleBlend;
      if (Math.abs(targetArtScale - displayArtScale) < 0.0005) displayArtScale = targetArtScale;
      const sole = cell.sheet === "extra" && cell.row === 7 ? SLEEP_FOOT_OFFSET : footOffset(cell.sheet, cell.row, cell.frame);
      // Derive the bounds from the same transform instead of forcing a layout
      // read immediately after moving the sprite.
      const width = NYO_WIDTH * scale * displayArtScale * Math.abs(scaleX);
      const height = NYO_HEIGHT * scale * displayArtScale * scaleY;
      const bounds = {
        left: x + NYO_WIDTH / 2 - width / 2,
        top: y + sole - sole * scale * displayArtScale * scaleY,
        width, height,
      };
      const visible = !(world.homePortrait || world.headingPerch) || (bounds.top + bounds.height > 0 && bounds.top < window.innerHeight);
      const hitLeft = bounds.left + bounds.width * 0.25;
      const hitTop = bounds.top + bounds.height * 0.2;
      const hitWidth = bounds.width * 0.5;
      const hitHeight = bounds.height * 0.75;
      const safe = visible && !dragging && !dialog && safePetHitbox(hitbox, hitLeft, hitTop, hitWidth, hitHeight, controls);
      sprite.style.transformOrigin = `42px ${sole}px`;
      sprite.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale * displayArtScale * scaleX}, ${scale * displayArtScale * scaleY})`;
      const useExtra = cell.sheet === "extra";
      const customReady = !useExtra || extraReadyRef.current;
      const key = `${cell.sheet}:${cell.row}:${cell.frame}`;
      if (customReady && key !== lastCell) {
        const cols = useExtra ? EXTRA_COLS : CORE_COLS;
        const rows = useExtra ? EXTRA_ROWS : CORE_ROWS;
        sprite.style.backgroundImage = `url("${useExtra ? EXTRA_ASSET : loaded}")`;
        sprite.style.backgroundSize = `${NYO_WIDTH * cols}px ${NYO_HEIGHT * rows}px`;
        sprite.style.backgroundPosition = `${-cell.frame * NYO_WIDTH}px ${-cell.row * NYO_HEIGHT}px`;
        lastCell = key;
      }
      sprite.dataset.art = customReady ? cell.sheet : "core";
      sprite.dataset.animation = pet.mode;
      sprite.dataset.behindDialog = String(Boolean(dialog));
      sprite.dataset.grounded = String(Boolean(pet.ground));
      sprite.dataset.surface = pet.ground ?? pet.wall ?? "";
      sprite.dataset.feet = pet.y.toFixed(2);
      sprite.dataset.energy = pet.energy.toFixed(1);
      sprite.dataset.intention = pet.intent?.kind ?? "";
      sprite.dataset.artScale = displayArtScale.toFixed(3);
      // The popup overlay uses z-index 99. Keep Nyo in his normal world and
      // temporarily render every one of his layers beneath that overlay.
      const backgroundLayer = dialog ? "98" : "";
      sprite.style.zIndex = backgroundLayer;
      bubble.style.zIndex = backgroundLayer;
      hitbox.style.zIndex = backgroundLayer;
      sprite.style.opacity = visible ? "1" : "0";
      const emoji = pet.emoteUntil > pet.clock ? pet.emote : pet.mode === "sleep" ? "Zzz" : "";
      if (bubble.textContent !== emoji) bubble.textContent = emoji;
      bubble.style.opacity = visible && emoji ? "1" : "0";
      bubble.style.transform = `translate3d(${Math.max(8, Math.min(window.innerWidth - 52, bounds.left + bounds.width / 2 - 20))}px, ${Math.max(8, bounds.top - 32)}px, 0)`;
      hitbox.style.transform = `translate3d(${hitLeft}px, ${hitTop}px, 0)`;
      hitbox.style.width = `${hitWidth}px`; hitbox.style.height = `${hitHeight}px`;
      hitbox.style.pointerEvents = safe ? "auto" : "none";
      hitbox.tabIndex = safe ? 0 : -1;
      if (reducedMotion.matches) {
        if (emoji || pet.poseUntil > pet.clock) schedule(100);
      } else if (visible || roaming) schedule(!roaming || RESTING_MODES.includes(pet.mode) ? 1000 / 12 : 0);
    };
    wakeRef.current = schedule;
    reactRef.current = (event) => {
      if (suppressClick && event.detail !== 0) { suppressClick = false; return; }
      if (pet && petReaction(pet)) schedule();
    };
    const onPointer = (event) => {
      const now = performance.now();
      pointer = { x: event.clientX, y: event.clientY, time: now };
      if (pickup && event.pointerId === pickup.pointerId) {
        const x = Math.max(8 + CARRIED_GRIP.x * pickup.scale,
          Math.min(window.innerWidth - 8 - (NYO_WIDTH - CARRIED_GRIP.x) * pickup.scale, event.clientX));
        pickup.swing = Math.max(-6, Math.min(6, (x - pickup.x) * 0.4));
        pickup.x = x;
        pickup.y = Math.max(8 + CARRIED_GRIP.y * pickup.scale,
          Math.min(window.innerHeight - 12 - (NYO_HEIGHT - CARRIED_GRIP.y) * pickup.scale, event.clientY));
        pickup.moved ||= Math.hypot(event.clientX - pickup.startX, event.clientY - pickup.startY) >= 6;
        schedule();
        return;
      }
      if (!pet || !roaming || pet.clock < restUntil || dragging || wasQuiet || currentDialog || event.target?.closest?.(CONTROL)) return;
      const point = { x: pointer.x + window.scrollX, y: pointer.y + window.scrollY };
      if (Math.hypot(point.x - pet.x, point.y - (pet.y - 45)) > 220) return;
      if (now > nextLook) {
        nextLook = now + 4000;
        if (Math.random() < 0.65) lookUntil = now + 1800;
      }
      if (pet.intent?.kind === "chase") {
        pet.intent.x = point.x;
        const support = world?.platforms.find((p) => p.id === pet.ground);
        if (support && pet.target?.kind === "walk") {
          pet.target.launchX = Math.max(support.left + 8, Math.min(support.right - 8, point.x));
          pet.direction = pet.target.launchX >= pet.x ? 1 : -1;
        }
        return;
      }
      if (requestInterest(pet, point, "chase")) schedule();
    };
    const onSelection = () => {
      window.clearTimeout(selectionTimer);
      selectionTimer = window.setTimeout(() => {
        if (document.hidden || dragging || pickup || currentDialog || !pet || !roaming || pet.clock < restUntil) return;
        const range = selectedRange();
        const point = selectionSurface(range, pet);
        if (selection && (!range || range.compareBoundaryPoints(0, selection) !== 0 || range.compareBoundaryPoints(2, selection) !== 0)) {
          selection = null;
          if (pet.intent?.kind === "selection") { pet.intent = null; pet.target = null; }
        }
        if (point && requestInterest(pet, point, "selection")) {
          selection = range; selectionExpires = pet.clock + 24; measure();
        }
      }, 350);
    };
    const onDown = (event) => {
      dragging = event.target !== hitbox;
      if (event.target !== hitbox || !desktop.matches || !pet || currentDialog || event.button !== 0 ||
          (event.pointerType && event.pointerType !== "mouse")) return;
      event.preventDefault();
      prepareCarryRef.current();
      suppressClick = false;
      pickup = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
        x: event.clientX, y: event.clientY, scale: renderScale * CARRIED_SCALE, swing: 0,
        active: false, moved: false, origin: { ...pet }, wasPlaced: userPlaced };
      hitbox.setPointerCapture?.(event.pointerId);
      schedule();
    };
    const onUp = (event) => {
      dragging = false;
      if (pickup && event.pointerId === pickup.pointerId) finishPickup(event.type !== "pointerup");
      else onSelection();
    };
    const onVisibility = () => {
      finishPickup(true);
      dragging = false;
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      window.clearTimeout(frameTimer);
      frameTimer = null;
      lastTime = null;
      if (!document.hidden) measure();
    };
    const onBlur = () => { dragging = false; finishPickup(true); };
    const onLostCapture = () => finishPickup(true);
    // A sudden light/dark flip is startling, same as a ceiling bump or a
    // missed jump - reuse that reaction rather than invent a new one.
    const onThemeChange = () => { if (pet && startleFromTheme(pet)) schedule(); };
    const observer = new MutationObserver((records) => {
      if (records.some((record) => !(record.target instanceof Element) ||
          !record.target.closest(".nyo-sprite, .nyo-reaction, .nyo-hitbox, .site-cursor"))) measure();
    });
    const content = document.querySelector(".tab-panel_list, .error_page");
    observer.observe(document.body, { childList: true, subtree: true });
    const resizeObserver = new ResizeObserver(measure);
    if (content) resizeObserver.observe(content);
    // AOS moves sections without changing their layout dimensions, so a
    // ResizeObserver alone cannot keep a heading perch aligned during entry.
    const onTransition = (event) => {
      if (event.propertyName !== "transform" || !(event.target instanceof Element) ||
          !event.target.closest(".tab-panel_list, .error_page")) return;
      if (event.type === "transitionrun") movingElements.add(event.target);
      else movingElements.delete(event.target);
      measure();
    };
    for (const animation of document.getAnimations?.() ?? []) {
      const target = animation.effect?.target;
      if (animation.transitionProperty === "transform" && animation.playState === "running" &&
          target instanceof Element && target.closest(".tab-panel_list, .error_page")) movingElements.add(target);
    }
    document.addEventListener("transitionrun", onTransition, true);
    document.addEventListener("transitionend", onTransition, true);
    document.addEventListener("transitioncancel", onTransition, true);
    const onResize = () => { finishPickup(true); measure(); };
    window.addEventListener("resize", onResize);
    // Scroll fires far more often than animation frames during a fling; rate-limit
    // it so it can't defeat readWorld()'s own ~500ms throttle in tick().
    let scrollDirtyAt = 0;
    const onScroll = () => {
      const now = performance.now();
      if (now - scrollDirtyAt > 150) { scrollDirtyAt = now; measure(); }
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onDown);
    hitbox.addEventListener("lostpointercapture", onLostCapture);
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("theme-change", onThemeChange);
    document.addEventListener("selectionchange", onSelection);
    document.addEventListener("visibilitychange", onVisibility);
    document.fonts?.addEventListener("loadingdone", measure);
    reducedMotion.addEventListener("change", reset);
    desktop.addEventListener("change", reset);
    schedule();
    return () => {
      disposed = true;
      clearPickup();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameTimer);
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onDown);
      hitbox.removeEventListener("lostpointercapture", onLostCapture);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("theme-change", onThemeChange);
      document.removeEventListener("selectionchange", onSelection);
      window.clearTimeout(selectionTimer);
      reactRef.current = () => {};
      wakeRef.current = () => {};
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("transitionrun", onTransition, true);
      document.removeEventListener("transitionend", onTransition, true);
      document.removeEventListener("transitioncancel", onTransition, true);
      document.fonts?.removeEventListener("loadingdone", measure);
      reducedMotion.removeEventListener("change", reset);
      desktop.removeEventListener("change", reset);
    };
  }, [loaded, lost]);

  if (!loaded) return null;
  return createPortal(
    <>
      <div ref={spriteRef} className="nyo-sprite" style={{ backgroundImage: `url("${loaded}")` }} aria-hidden="true" />
      <span ref={reactionRef} className="nyo-reaction" aria-hidden="true" />
      <button ref={hitboxRef} className="nyo-hitbox" type="button" aria-label="Pet Nyo" onClick={(event) => reactRef.current(event)} />
    </>, document.body
  );
}
