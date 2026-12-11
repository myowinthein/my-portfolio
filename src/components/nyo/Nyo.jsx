import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { continuePetInScene, createPet, gazeCell, NYO_HEIGHT, NYO_WIDTH, petCell, petMemory, poseIsMoving, relocatePet, sleepBlend, stepPet, stepRestingPet } from "../../../utils/nyo";
import { createWorldReader, readNyoViewport } from "./world";
import { petReaction, requestInterest, requestPawReach, startleFromTheme } from "../../../utils/nyo-behavior";
import { carryGrip, drawFrame, frameMetrics, parachuteHands, poseBounds } from "../../../utils/nyo-art";
import { NYO_SIZE } from "../../../utils/nyo-config";
import { clearNyoEmote, nyoEmote } from "../../../utils/nyo-emotes";
import { CONTROL, dropSurface, readControlRects, safePetHitbox, selectedRange, selectionSurface } from "./interactions";
import { createNyoAssetLoader, nyoMediaPreferences } from "./assets";

const RESTING_MODES = ["idle", "wait", "wave", "proud", "sad", "sit", "sleepy", "sleep", "stretch", "pet", "reach", "investigate", "ledge"];
const RESTFUL_POSES = ["sleep", "sleepy", "stretch", "sit"];
const PAGE_RISE_ANIMATION = "page-rise";
const MIN_PERCH_TRANSFER_SECONDS = 0.3;
const MAX_PERCH_TRANSFER_SECONDS = 0.65;
const PERCH_TRANSFER_SPEED = 1000;
export default function Nyo({ sceneKey, lost = false }) {
  const [loaded, setLoaded] = useState(null);
  const spriteRef = useRef(null);
  const blendRef = useRef(null);
  const parachuteRef = useRef(null);
  const canopyRef = useRef(null);
  const ropesRef = useRef(null);
  const assetUrlsRef = useRef({});
  const reactionRef = useRef(null);
  const hitboxRef = useRef(null);
  const wakeRef = useRef(() => {});
  const reactRef = useRef(() => {});
  const carriedAssetRef = useRef(null);
  const prepareCarryRef = useRef(() => {});
  const requestAssetsRef = useRef(() => {});
  const sceneRef = useRef(sceneKey);
  useEffect(() => { sceneRef.current = sceneKey; wakeRef.current(); }, [sceneKey]);

  useEffect(() => {
    const loader = createNyoAssetLoader({
      onCore(url) { assetUrlsRef.current.core = url; setLoaded(url); },
      onSheet(name, url) {
        assetUrlsRef.current[name] = url;
        if (name === "special") carriedAssetRef.current = url;
        wakeRef.current();
      },
    });
    requestAssetsRef.current = loader.request;
    prepareCarryRef.current = () => loader.request('special');
    return () => {
      loader.dispose(); requestAssetsRef.current = () => {}; prepareCarryRef.current = () => {};
      carriedAssetRef.current = null; assetUrlsRef.current = {};
    };
  }, []);

  useEffect(() => {
    const sprite = spriteRef.current;
    if (!loaded || !sprite) return;
    const { desktop, reduced: reducedMotion } = nyoMediaPreferences();
    const readWorld = createWorldReader();
    let world = null;
    let controls = [];
    let controlRects = [];
    let controlsDirty = true;
    const controlAnimations = new Map();
    let pet = null;
    let frameId = null;
    let frameTimer = null;
    let disposed = false;
    let roaming = false;
    let lastX = 0;
    let lastY = 0;
    let wasVisible = false;
    let perchTransfer = null;
    let restAfterSceneLanding = null;
    const movingElements = new Set();
    let ridingSurface = null;
    let lastTime = null;
    let lastMeasure = -Infinity;
    let lastMeasuredScrollY = 0;
    let currentScene = sceneRef.current;
    let pointer = null;
    let dirty = true;
    let selection = null;
    let selectionExpires = 0;
    let selectionTimer;
    let dragging = false;
    let nextLook = 0;
    let lookUntil = 0;
    let wasQuiet = false;
    let currentDialog = null;
    let relocate = false;
    let readingUntil = 0;
    const sceneMemory = new Map();
    let pickup = null;
    let userPlaced = false;
    let dropTarget = null;
    let restUntil = 0;
    let suppressClick = false;
    const blendSprite = blendRef.current;
    const parachute = parachuteRef.current;
    const bubble = reactionRef.current;
    const hitbox = hitboxRef.current;
    const schedule = (delay = 0) => {
      window.clearTimeout(frameTimer);
      frameTimer = null;
      if (disposed || frameId !== null || document.hidden) return;
      if (delay > 0) frameTimer = window.setTimeout(() => { frameTimer = null; schedule(); }, delay);
      else frameId = requestAnimationFrame(tick);
    };
    const measure = () => { dirty = true; controlsDirty = true; schedule(); };
    const reset = () => {
      finishPickup(true); userPlaced = false; dropTarget = null; restUntil = 0;
      perchTransfer = null; relocate = Boolean(pet); measure();
    };
    const clearPickup = () => {
      const previous = pickup;
      pickup = null;
      document.documentElement.classList.remove("has-nyo-drag");
      if (previous && hitbox.hasPointerCapture?.(previous.pointerId)) hitbox.releasePointerCapture(previous.pointerId);
      if (previous?.active) { hitbox.style.pointerEvents = "none"; hitbox.tabIndex = -1; }
      return previous;
    };
    const carriedCell = (elapsed = 0) => petCell({ mode: 'carried', time: reducedMotion.matches ? 0 : elapsed });
    const finishPickup = (cancelled = false) => {
      const previous = clearPickup();
      if (!previous) return;
      suppressClick = previous.active || cancelled;
      if (!previous.active || !pet) return;
      world = readWorld({ freePlacement: true });
      controls = [...document.querySelectorAll(CONTROL)];
      // Pointer-up can arrive before the next frame. Use its final coordinates
      // with the same nape/feet anchors as the carried renderer.
      const cell = carriedCell(previous.elapsed);
      const metrics = frameMetrics(cell), grip = carryGrip(cell);
      pet.x = previous.x + window.scrollX;
      pet.y = previous.y + window.scrollY + (metrics.sole - grip.y) * metrics.scale;
      dropTarget = dropSurface(world, pet.x, pet.y, { x: previous.x + window.scrollX, y: previous.y + window.scrollY });
      if (!dropTarget) {
        Object.assign(pet, previous.origin, petMemory(pet));
        userPlaced = previous.wasPlaced;
      } else {
        pet.x = dropTarget.x;
        Object.assign(pet, { mode: "fall", time: 0, ground: null, wall: null, target: null,
          intent: null, jumpGoal: null, jumpPoint: null, climbGoal: null, celebrateLanding: false, poseOverride: null, vx: 0, vy: 0,
          fallStartY: pet.y, airTime: 0, parachute: false, parachuteTried: true });
        if (reducedMotion.matches || dropTarget.top <= pet.y + 12) {
          pet.y = dropTarget.top; pet.ground = dropTarget.id;
          pet.mode = reducedMotion.matches ? "idle" : "land";
          pet.wait = 0.8; dropTarget = null; restUntil = pet.clock + 15;
        }
      }
      dirty = true;
      schedule();
    };
    const resolvedCell = (state) => {
      // Reduced motion holds the current posture's first frame, so sleep text
      // still accompanies a sleeping body instead of the generic standing pose.
      const pose = reducedMotion.matches ? { ...state, time: 0,
        poseOverride: state.poseOverride === "theme" ? null : state.poseOverride } : state;
      let cell = petCell(pose);
      if (!assetUrlsRef.current[cell.sheet]) cell = petCell(pose, false);
      if (!assetUrlsRef.current[cell.sheet]) cell = { sheet: "core", row: 0, frame: 0 };
      return cell;
    };
    const renderCarried = (dt) => {
      pet.clock += dt; pickup.elapsed = (pickup.elapsed ?? 0) + dt;
      const cell = carriedCell(pickup.elapsed);
      const m = frameMetrics(cell), grip = carryGrip(cell);
      pet.x = pickup.x + window.scrollX;
      pet.y = pickup.y + window.scrollY + (m.sole - grip.y) * m.scale;
      pickup.swing *= Math.exp(-dt * 10);
      const y = pet.y - window.scrollY;
      lastX = pickup.x; lastY = y; wasVisible = true;
      drawFrame(sprite, cell, pickup.x, y, { url: carriedAssetRef.current, anchor: grip, rotation: reducedMotion.matches ? 0 : pickup.swing });
      sprite.dataset.animation = "carried"; sprite.dataset.art = "special";
      sprite.dataset.feet = pet.y.toFixed(2); sprite.dataset.standardScale = String(NYO_SIZE.scale);
      bubble.style.opacity = "0"; blendSprite.style.opacity = "0"; parachute.style.opacity = "0";
      hitbox.style.transform = "translate3d(0, 0, 0)";
      hitbox.style.width = `${window.innerWidth}px`; hitbox.style.height = `${window.innerHeight}px`;
      hitbox.style.pointerEvents = "auto";
      if (!reducedMotion.matches) schedule();
    };
    const tick = (now) => {
      frameId = null;
      if (disposed || document.hidden) { lastTime = null; return; }
      const dt = lastTime === null ? 0 : Math.max(0, Math.min((now - lastTime) / 1000, 0.1));
      lastTime = now;
      const quiet = dragging || now < readingUntil || Boolean(document.activeElement?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'));
      const sceneChanged = currentScene !== sceneRef.current;
      if (dirty || sceneChanged) currentDialog = [...document.querySelectorAll('[role="dialog"], .custom-overlay')].find((element) => {
        const style = getComputedStyle(element);
        return element.getClientRects().length && style.display !== "none" && style.visibility !== "hidden";
      });
      const dialog = currentDialog;
      if (dialog && pickup) finishPickup(true);
      if (sceneChanged) {
        if (clearPickup()) suppressClick = true;
        userPlaced = false; dropTarget = null; restUntil = 0;
        ridingSurface = null;
        perchTransfer = null;
        if (pet) sceneMemory.set(currentScene, { visited: pet.visited, failed: pet.failed });
        currentScene = sceneRef.current;
        dirty = true;
        window.clearTimeout(selectionTimer);
        selection = null;
        if (pet) {
          Object.assign(pet, sceneMemory.get(currentScene) ?? { visited: [], failed: [] });
          pet.target = null; pet.intent = null; pet.poseOverride = null; pet.parachute = false;
          clearNyoEmote(pet);
        }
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
      const previousSupport = world?.platforms.find(surface => surface.id === pet?.ground);
      const previousWall = world?.walls.find(wall => wall.id === pet?.wall);
      const view = readNyoViewport();
      if (dirty || (movingElements.size && now - lastMeasure >= 1000 / 12) || (roaming && now - lastMeasure > 500)) {
        world = readWorld({ includeHeadingPerch: !desktop.matches, freePlacement: userPlaced, standingOn: pet?.ground });
        world.platforms = world.platforms.filter((p) => p.id === "floor" || (p.top >= view.top + 95 && p.top < view.floor));
        world.walls = world.walls.filter((w) => world.platforms.some((p) => p.id === w.id));
        // Re-querying the control list is the expensive part of safePetHitbox;
        // only do it when the world itself is re-measured, not on every frame.
        controls = [...document.querySelectorAll(CONTROL)];
        controlRects = readControlRects(controls, hitbox); controlsDirty = false;
        world.runObstacles = controlRects.map(r => ({ left:r.left+window.scrollX, right:r.right+window.scrollX,
          top:r.top+window.scrollY, bottom:r.bottom+window.scrollY }));
        lastMeasure = now;
        lastMeasuredScrollY = view.top;
        dirty = false;
      }
      // The viewport bounds move with scrolling even when DOM surfaces are cached.
      world.platforms.find(surface => surface.id === "floor").top = view.floor;
      world.ceiling = view.ceiling;
      if (!pet) pet = createPet(world, view);
      else if (relocate) { relocatePet(pet, world, view); relocate = false; }
      pet.emoteQuiet = Boolean(quiet || dialog || reducedMotion.matches);
      if (pickup?.active) { renderCarried(dt); return; }
      const attachment = pet.ground === "perch"
        ? world.headingPerch ? "heading-perch" : world.homePortrait ? "home-portrait" : null
        : pet.wall ?? pet.ground;
      const motion = readWorld.trackMotion(attachment, movingElements, attachment === ridingSurface);
      ridingSurface = motion?.moving ? attachment : null;
      if (motion) {
        if (attachment === "heading-perch") world.headingPerch = { left: motion.left, top: motion.top };
        else if (attachment === "home-portrait") Object.assign(world.homePortrait, { right: motion.right, bottom: motion.bottom });
        else if (pet.ground && previousSupport && motion.top >= view.top + 95 && motion.top < view.floor) {
          pet.x += motion.left - previousSupport.left;
          pet.y = motion.top;
          const platform = { id: attachment, left: motion.left, right: motion.right, top: motion.top };
          world.platforms = [...world.platforms.filter(surface => surface.id !== attachment), platform];
        } else if (pet.wall && previousWall) {
          pet.y += motion.top - previousWall.top;
        }
        const wall = world.walls.find(wall => wall.id === attachment);
        if (wall) Object.assign(wall, { left: motion.left, right: motion.right, top: motion.top, bottom: motion.bottom });
      }
      roaming = desktop.matches && !reducedMotion.matches && !world.homePortrait?.mobile && !world.headingPerch;
      if (sceneChanged) {
        const rest = restAfterSceneLanding ?? (RESTFUL_POSES.includes(pet.mode)
          ? { mode: pet.mode, time: pet.time, wait: pet.wait }
          : null);
        restAfterSceneLanding = null;
        if (roaming) {
          if (wasVisible) {
            // The router can change the document scroll position during navigation.
            continuePetInScene(pet, world, view, {
              x: lastX + window.scrollX,
              y: lastY + window.scrollY,
            });
          } else {
            relocatePet(pet, world, view);
          }
          if (pet.ground) Object.assign(pet, rest);
          else restAfterSceneLanding = rest;
        } else {
          Object.assign(pet, rest);
          if (wasVisible && !reducedMotion.matches) perchTransfer = { x: lastX, y: lastY, elapsed: 0, duration: null };
        }
      }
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
      if (roaming || userPlaced) {
        let support = world.platforms.find((surface) => surface.id === pet.ground &&
          pet.x >= surface.left - 10 && pet.x <= surface.right + 10);
        if (reducedMotion.matches && !support) {
          const landing = dropSurface(world, pet.x, pet.y);
          if (landing) {
            pet.x = landing.x; pet.y = landing.top; pet.ground = landing.id;
            pet.mode = "idle"; pet.time = 0;
            support = landing;
          } else {
            userPlaced = false; dirty = true; schedule(); return;
          }
        }
        const restingBehindDialog = (dialog || quiet || motion?.moving) && support;
        if (restingBehindDialog || (support && pet.clock < restUntil) || reducedMotion.matches) {
          pet.target = null; pet.intent = null; pet.vx = 0;
          if (["walk", "run", "prepare"].includes(pet.mode)) { pet.mode = "idle"; pet.time = 0; }
          if (support) pet.y = support.top;
          stepRestingPet(pet, dt);
        } else if (!pickup && (!support || document.activeElement !== hitbox || !hitbox.matches(":focus-visible"))) {
          const landing = dropTarget && world.platforms.find((surface) => surface.id === dropTarget.id);
          stepPet(pet, landing ? { ...world, platforms: [landing], walls: [] } : world, dt);
          if (dropTarget && pet.ground) { dropTarget = null; restUntil = pet.clock + 15; }
        } else pet.clock += dt;
        const outside = !Number.isFinite(pet.x) || !Number.isFinite(pet.y) ||
          (world.homePortrait && pet.x > world.width - 50) ||
          pet.y < view.top - NYO_HEIGHT * 2 || pet.y > view.bottom + NYO_HEIGHT * 2;
        // Recovery only: ceiling/floor contacts are handled by physics, not respawning.
        if (outside) {
          relocatePet(pet, world, view);
        }
        if (restAfterSceneLanding && pet.ground) {
          Object.assign(pet, restAfterSceneLanding);
          restAfterSceneLanding = null;
        }
        cell = resolvedCell(pet);
        if (lost && ["idle", "proud"].includes(pet.mode)) cell = resolvedCell({ ...pet, mode: "wait" });
        if (!reducedMotion.matches && ["idle", "sit", "wait"].includes(pet.mode) && !(pet.poseOverride && pet.poseUntil > pet.clock) && pointer && now < lookUntil && !quiet) {
          const dx = pointer.x + window.scrollX - pet.x;
          const dy = pointer.y + window.scrollY - (pet.y - 55);
          if (Math.hypot(dx, dy) < 450 && assetUrlsRef.current.extra) cell = gazeCell(dx, dy);
        }
        x = pet.x - window.scrollX; y = pet.y - window.scrollY;
      } else {
        if (pet.ground !== "perch") {
          const restful = RESTFUL_POSES.includes(pet.mode);
          Object.assign(pet, { ground: "perch", wall: null, target: null, intent: null, vx: 0, vy: 0 });
          if (!restful) Object.assign(pet, { mode: "idle", time: 0 });
        }
        stepRestingPet(pet, dt);
        cell = resolvedCell(pet);
        x = (desktop.matches ? 16 : 128) + NYO_WIDTH / 2;
        y = Math.max(NYO_HEIGHT + 16, window.innerHeight - (desktop.matches ? 70 : 89));
        if (world.homePortrait) {
          x = world.homePortrait.right - window.scrollX - NYO_WIDTH / 2 - 16;
          y = world.homePortrait.bottom - window.scrollY;
        }
        if (world.headingPerch) {
          x = world.headingPerch.left - window.scrollX + NYO_WIDTH / 2;
          y = world.headingPerch.top - window.scrollY;
        }
        if (perchTransfer) {
          perchTransfer.duration ??= Math.max(MIN_PERCH_TRANSFER_SECONDS, Math.min(MAX_PERCH_TRANSFER_SECONDS,
            Math.hypot(x - perchTransfer.x, y - perchTransfer.y) / PERCH_TRANSFER_SPEED));
          // Keep the move visible even if preparing the route delays a frame.
          if (!sceneChanged) perchTransfer.elapsed += Math.min(dt, 1 / 30);
          const progress = Math.min(1, perchTransfer.elapsed / perchTransfer.duration);
          const eased = progress * progress * (3 - 2 * progress);
          x = perchTransfer.x + (x - perchTransfer.x) * eased;
          y = perchTransfer.y + (y - perchTransfer.y) * eased;
          if (progress === 1) perchTransfer = null;
        }
        pet.x = x + window.scrollX; pet.y = y + window.scrollY;
      }
      const flip = (["climb", "hang", "ledge", "run"].includes(pet.mode) ? pet.direction :
        ["reach", "investigate"].includes(pet.mode) ? pet.lookDirection : 1) ?? 1;
      const blend = !reducedMotion.matches && assetUrlsRef.current.extra ? sleepBlend(pet) : null;
      const bounds = poseBounds(cell, x, y, flip);
      for (const element of controlAnimations.keys()) if (!element.isConnected) controlAnimations.delete(element);
      if (controlsDirty || movingElements.size || controlAnimations.size) {
        controlRects = readControlRects(controls, hitbox); controlsDirty = false;
      }
      const displayArtScale = frameMetrics(cell).scale;

      const visible = !(world.homePortrait || world.headingPerch) || (bounds.top + bounds.height > 0 && bounds.top < window.innerHeight);
      lastX = x; lastY = y; wasVisible = visible;
      const hitLeft = bounds.left + bounds.width * 0.25;
      const hitTop = bounds.top + bounds.height * 0.2;
      const hitWidth = bounds.width * 0.5;
      const hitHeight = bounds.height * 0.75;
      const safe = visible && !dragging && !dialog && safePetHitbox(hitbox, hitLeft, hitTop, hitWidth, hitHeight, controls, controlRects);
      drawFrame(sprite, cell, x, y, { flip, opacity:1-(blend?.amount??0), url:assetUrlsRef.current[cell.sheet] });
      if (blend) drawFrame(blendSprite, blend.cell, x, y, { opacity:blend.amount, url:assetUrlsRef.current.extra });
      else blendSprite.style.opacity = "0";
      sprite.dataset.art = cell.sheet;
      sprite.dataset.standardScale = String(NYO_SIZE.scale);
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
      sprite.style.zIndex = backgroundLayer; blendSprite.style.zIndex = backgroundLayer; parachute.style.zIndex = dialog ? "98" : "";
      bubble.style.zIndex = backgroundLayer;
      hitbox.style.zIndex = backgroundLayer;
      if (!visible) { sprite.style.opacity = "0"; blendSprite.style.opacity = "0"; }
      parachute.style.opacity = "0";
      if (visible && pet.parachute && cell.sheet === "special" && !reducedMotion.matches) {
        const hands = parachuteHands(cell, x, y), opening = Math.min(1,pet.parachuteTime/.35);
        const left = x-80, top = hands[0].y-125;
        parachute.style.transform = `translate3d(${left}px, ${top}px, 0)`;
        parachute.style.opacity = String(opening);
        canopyRef.current.setAttribute("transform",`translate(80 0) scale(${opening} 1) translate(-80 0)`);
        const a=hands[0].x-left,b=hands[1].x-left;
        ropesRef.current.setAttribute("d",`M${80+(8-80)*opening} 48L${a} 125M${80+(56-80)*opening} 48L${a} 125M${80+(104-80)*opening} 48L${b} 125M${80+(152-80)*opening} 48L${b} 125`);
      }
      const emoji = nyoEmote(pet, { quiet: Boolean(quiet || dialog), reducedMotion: reducedMotion.matches });
      if (bubble.textContent !== emoji) bubble.textContent = emoji;
      bubble.style.opacity = visible && emoji ? "1" : "0";
      bubble.style.transform = `translate3d(${Math.max(8, Math.min(window.innerWidth - 52, bounds.left + bounds.width / 2 - 20))}px, ${Math.max(8, bounds.top - 32)}px, 0)`;
      hitbox.style.transform = `translate3d(${hitLeft}px, ${hitTop}px, 0)`;
      hitbox.style.width = `${hitWidth}px`; hitbox.style.height = `${hitHeight}px`;
      hitbox.style.pointerEvents = safe ? "auto" : "none";
      hitbox.tabIndex = safe ? 0 : -1;
      if (reducedMotion.matches) {
        if (controlAnimations.size) schedule(16);
        else if (emoji || pet.poseUntil > pet.clock) schedule(100);
      } else if (visible || roaming || perchTransfer) {
        const moving = perchTransfer || movingElements.size || controlAnimations.size || poseIsMoving(pet);
        schedule(moving || (roaming && !RESTING_MODES.includes(pet.mode)) ? 0 : 1000 / 12);
      }
    };
    wakeRef.current = schedule;
    reactRef.current = (event) => {
      if (suppressClick && event.detail !== 0) { suppressClick = false; return; }
      if (!pickup && pet) {
        requestAssetsRef.current('actions');
        if (petReaction(pet)) schedule();
      }
    };
    const onPointer = (event) => {
      const now = performance.now();
      const previousPointer = pointer;
      pointer = { x: event.clientX, y: event.clientY, time: now };
      const fast = previousPointer && now-previousPointer.time < 250 && Math.hypot(pointer.x-previousPointer.x,pointer.y-previousPointer.y) > 12;
      if (pickup && event.pointerId === pickup.pointerId) {
        const margin = NYO_WIDTH * NYO_SIZE.scale / 2 + 8;
        const x = Math.max(margin,
          Math.min((document.documentElement.clientWidth || window.innerWidth) - margin, event.clientX));
        pickup.swing = Math.max(-3, Math.min(3, (x - pickup.x) * 0.12));
        pickup.x = x;
        pickup.y = Math.max(50,
          Math.min(window.innerHeight - NYO_HEIGHT - 12, event.clientY));
        pickup.moved ||= Math.hypot(event.clientX - pickup.startX, event.clientY - pickup.startY) >= 6;
        schedule();
        return;
      }
      if (!pet || pet.clock < restUntil || dragging || wasQuiet || currentDialog || event.target?.closest?.(CONTROL)) return;
      const point = { x: pointer.x + window.scrollX, y: pointer.y + window.scrollY };
      if (Math.hypot(point.x - pet.x, point.y - (pet.y - 45)) > 220) return;
      requestAssetsRef.current('extra');
      requestAssetsRef.current('special');
      if (now > nextLook) {
        nextLook = now + 4000;
        if (Math.random() < 0.65) lookUntil = now + 1800;
      }
      if (requestPawReach(pet, point)) { schedule(); return; }
      if (!roaming) return;
      point.fast = Boolean(fast);
      if (pet.intent?.kind === "chase") {
        // Finish a burst toward its safe destination before following a reversal.
        if (pet.mode === "run") return;
        pet.intent.x = point.x;
        const support = world?.platforms.find((p) => p.id === pet.ground);
        if (support && pet.target?.kind === "walk") {
          pet.target.launchX = Math.max(support.left + 8, Math.min(support.right - 8, point.x));
          if (pet.mode !== "run") pet.direction = pet.target.launchX >= pet.x ? 1 : -1;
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
      if (event.target === hitbox) requestAssetsRef.current('actions');
      if (event.target !== hitbox || !desktop.matches || !pet || currentDialog || event.button !== 0 ||
          (event.pointerType && event.pointerType !== "mouse")) return;
      event.preventDefault();
      prepareCarryRef.current();
      suppressClick = false;
      pickup = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
        x: event.clientX, y: event.clientY, swing: 0,
        active: false, moved: false, origin: { ...pet }, wasPlaced: userPlaced };
      hitbox.setPointerCapture?.(event.pointerId);
      schedule();
    };
    const onUp = (event) => {
      dragging = false;
      if (pickup && event.pointerId === pickup.pointerId) {
        if (event.type === "pointerup") onPointer(event);
        finishPickup(event.type !== "pointerup");
      }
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
    const onThemeChange = () => { if (pet && startleFromTheme(pet)) { requestAssetsRef.current('actions'); schedule(); } };
    const observer = new MutationObserver((records) => {
      if (records.some((record) => !(record.target instanceof Element) ||
          !record.target.closest(".nyo-sprite, .nyo-reaction, .nyo-hitbox, .nyo-parachute, .site-cursor"))) measure();
    });
    const content = document.querySelector(".tab-panel_list, .error_page");
    observer.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["class", "style", "hidden", "aria-hidden", "open"] });
    const resizeObserver = new ResizeObserver(measure);
    if (content) resizeObserver.observe(content);
    // Entrance motion can move a support without notifying ResizeObserver.
    const geometryProperty = /^(transform|translate|scale|rotate|width|height|top|left|right|bottom|margin.*|padding.*|font.*|lineHeight|line-height|gap|flex.*|grid.*)$/;
    const hasControls = target => target instanceof Element &&
      !target.closest('.nyo-sprite, .nyo-hitbox, .nyo-reaction, .nyo-parachute, .site-cursor') &&
      (target.matches(CONTROL) || target.querySelector(CONTROL));
    const trackControls = (target, key, active) => {
      if (!hasControls(target)) return;
      const properties = controlAnimations.get(target) ?? new Set();
      if (active) properties.add(key); else properties.delete(key);
      if (properties.size) controlAnimations.set(target, properties); else controlAnimations.delete(target);
      controlsDirty = true; schedule();
    };
    const trackMovingSurface = (target, active) => {
      if (!(target instanceof Element) || !target.closest(".tab-panel_list, .error_page")) return;
      if (active) movingElements.add(target);
      else movingElements.delete(target);
      measure();
    };
    const onTransition = (event) => {
      const active = event.type === "transitionrun";
      if (geometryProperty.test(event.propertyName)) trackControls(event.target, `transition:${event.propertyName}`, active);
      if (event.propertyName === "transform") trackMovingSurface(event.target, active);
    };
    const onAnimation = (event) => {
      const active = event.type === "animationstart";
      trackControls(event.target, `animation:${event.animationName}`, active);
      if (event.animationName === PAGE_RISE_ANIMATION) trackMovingSurface(event.target, active);
    };
    for (const animation of document.getAnimations?.() ?? []) {
      if (animation.playState !== 'running') continue;
      const target = animation.effect?.target;
      if (geometryProperty.test(animation.transitionProperty)) trackControls(target, `transition:${animation.transitionProperty}`, true);
      else if (animation.animationName && animation.effect?.getKeyframes?.().some(frame => Object.keys(frame).some(key => geometryProperty.test(key)))) {
        trackControls(target, `animation:${animation.animationName}`, true);
      }
      if (animation.transitionProperty === "transform" || animation.animationName === PAGE_RISE_ANIMATION) {
        trackMovingSurface(target, true);
      }
    }
    document.addEventListener("transitionrun", onTransition, true);
    document.addEventListener("transitionend", onTransition, true);
    document.addEventListener("transitioncancel", onTransition, true);
    for (const type of ['animationstart', 'animationend', 'animationcancel']) document.addEventListener(type, onAnimation, true);
    const onResize = () => { finishPickup(true); measure(); };
    window.addEventListener("resize", onResize);
    // Scroll fires far more often than animation frames during a fling; rate-limit
    // it so it can't defeat readWorld()'s own ~500ms throttle in tick().
    let scrollDirtyAt = -Infinity;
    const onScroll = () => {
      readingUntil = performance.now() + 1800;
      controlsDirty = true; schedule();
      const now = performance.now();
      if (now - scrollDirtyAt > 150 || Math.abs(window.scrollY - lastMeasuredScrollY) > window.innerHeight / 2) {
        scrollDirtyAt = now;
        measure();
      }
    };
    const onControlChange = event => {
      if (event.target instanceof Element && event.target !== hitbox && event.target.closest(CONTROL)) {
        controlsDirty = true; schedule();
      }
    };
    for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) window.addEventListener(type, onControlChange);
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
      for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) window.removeEventListener(type, onControlChange);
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
      for (const type of ['animationstart', 'animationend', 'animationcancel']) document.removeEventListener(type, onAnimation, true);
      document.fonts?.removeEventListener("loadingdone", measure);
      reducedMotion.removeEventListener("change", reset);
      desktop.removeEventListener("change", reset);
    };
  }, [loaded, lost]);

  if (!loaded) return null;
  return createPortal(
    <>
      <div ref={spriteRef} className="nyo-sprite" style={{ backgroundImage: `url("${loaded}")` }} aria-hidden="true" />
      <div ref={blendRef} className="nyo-sprite nyo-sprite-transition" aria-hidden="true" />
      <svg ref={parachuteRef} className="nyo-parachute" viewBox="0 0 160 140" aria-hidden="true">
        <path ref={ropesRef} fill="none" stroke="#9caaac" strokeWidth="1.5" />
        <g ref={canopyRef}>
          <path d="M8 48C13-8 147-8 152 48Q128 34 104 48Q80 34 56 48Q32 34 8 48Z" fill="#e6ae45" stroke="#576367" strokeWidth="1.5" />
          <path d="M56 48Q57 9 80 4Q103 9 104 48Q80 34 56 48Z" fill="#2cb1bc" />
        </g>
      </svg>
      <span ref={reactionRef} className="nyo-reaction" aria-hidden="true" />
      <button ref={hitboxRef} className="nyo-hitbox" type="button" aria-label="Pet Nyo" onFocus={() => requestAssetsRef.current('actions')} onPointerEnter={() => requestAssetsRef.current('actions')} onClick={(event) => reactRef.current(event)} />
    </>, document.body
  );
}
