import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ISLANDS, WARDROBE_OUTFITS, type IslandDef } from '../data/worldSeed';
import { getTimePhase, shouldStreetLampsBeLit, type WeatherType } from '../logic/worldClock';
import { BRIDGE_HALF_WIDTH, FEET_OFFSET, bridgePairs, buildWalkMap, clampToWalkable, planPath, stepOnWalkable } from '../logic/worldGeometry';
import type { AvatarState, CharacterRecord, CompanionState } from '../types/app';

export interface WorldCanvasHandle {
  focusIsland: (islandId: string) => void;
  resetOverview: () => void;
  warpCompanionToAvatar: () => void;
  getCanvas: () => HTMLCanvasElement | null;
  zoomBy: (factor: number) => void;
  focusAvatar: () => void;
}

const WALK_MAP = buildWalkMap(ISLANDS);
const BRIDGES = bridgePairs(ISLANDS);

/** Keeps a saved avatar position on land (older saves could be anywhere in the sky). */
function onLand(x: number, y: number) {
  const feet = clampToWalkable(WALK_MAP, { x, y: y + FEET_OFFSET });
  return { x: feet.x, y: feet.y - FEET_OFFSET };
}

interface WorldCanvasProps {
  mode: 'free' | 'avatar';
  activeIslandId: string;
  simMinutes: number;
  weather: WeatherType;
  avatar: AvatarState;
  companion: CompanionState;
  characters: CharacterRecord[];
  guidedTarget: { x: number; y: number; label: string } | null;
  pausedByModal?: boolean;
  /** Photo mode: the camera is free, clicks do nothing, and UI hints are not drawn. */
  photoMode?: boolean;
  hideLabels?: boolean;
  onSelectBuilding: (panel: 'agency' | 'lifestyle' | 'business' | 'characters' | 'backup', subTab?: string) => void;
  onSelectCharacter: (character: CharacterRecord) => void;
  onBoardWhale: (targetIslandId: string) => void;
  onAvatarMoveEnd: (x: number, y: number, islandId: string) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

const PARTICLE_COUNT = 56;

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped);
  return `rgb(${r},${g},${bl})`;
}

function getSkyPalette(simMinutes: number, weather: WeatherType): { top: string; bottom: string; darkness: number } {
  const phase = getTimePhase(simMinutes);
  let top: [number, number, number] = [125, 178, 224];
  let bottom: [number, number, number] = [232, 240, 246];
  let darkness = 0;

  if (phase === 'dawn') {
    top = [106, 118, 168];
    bottom = [245, 198, 170];
    darkness = 0.12;
  } else if (phase === 'morning') {
    top = [118, 176, 228];
    bottom = [235, 243, 248];
    darkness = 0;
  } else if (phase === 'afternoon') {
    top = [92, 160, 220];
    bottom = [226, 238, 245];
    darkness = 0;
  } else if (phase === 'sunset') {
    top = [88, 76, 134];
    bottom = [238, 152, 112];
    darkness = 0.24;
  } else if (phase === 'twilight') {
    top = [38, 44, 86];
    bottom = [108, 92, 140];
    darkness = 0.48;
  } else {
    top = [16, 22, 46];
    bottom = [38, 48, 84];
    darkness = 0.65;
  }

  if (weather === 'thunderstorm' || weather === 'rain') {
    top = [Math.round(top[0] * 0.68), Math.round(top[1] * 0.72), Math.round(top[2] * 0.78)];
    bottom = [Math.round(bottom[0] * 0.72), Math.round(bottom[1] * 0.75), Math.round(bottom[2] * 0.8)];
    darkness = Math.min(0.72, darkness + 0.16);
  } else if (weather === 'golden_light') {
    bottom = [252, 224, 158];
    darkness = Math.max(0, darkness - 0.12);
  }

  return {
    top: lerpColor(top, top, 0),
    bottom: lerpColor(bottom, bottom, 0),
    darkness,
  };
}

export const WorldCanvas = forwardRef<WorldCanvasHandle, WorldCanvasProps>((props, ref) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  // Mutable simulation refs decoupled from React 60Hz reconciliation
  const cameraRef = useRef({ x: 0, y: -25, zoom: 0.72, targetX: 0, targetY: -25 });
  const avatarPosRef = useRef({
    ...onLand(props.avatar.x, props.avatar.y),
    walkPhase: 0,
    path: [] as Array<{ x: number; y: number }>,
    keyWalking: false,
  });
  const companionPosRef = useRef({ x: props.avatar.x - 28, y: props.avatar.y - 18, bob: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, camStartX: 0, camStartY: 0 });
  const hoverLabelRef = useRef<{ text: string; sx: number; sy: number } | null>(null);
  const whaleToastRef = useRef<string | null>(null);
  const resumeLoopRef = useRef<(() => void) | null>(null);

  // Pre-allocated particle ring buffer (Zero GC inside rAF)
  const particlesRef = useRef<Particle[]>(
    Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      x: (i * 137) % 1400,
      y: (i * 97) % 900,
      vx: -18 + (i % 7) * 5,
      vy: 45 + (i % 5) * 18,
      size: 2 + (i % 3),
      alpha: 0.35 + (i % 4) * 0.15,
      phase: i * 0.4,
    }))
  );

  // Sync avatar pos when island fast-travel changes explicitly
  useEffect(() => {
    const safe = onLand(props.avatar.x, props.avatar.y);
    // Saving the current position echoes back here; keep an in-progress walk in that case.
    if (Math.hypot(safe.x - avatarPosRef.current.x, safe.y - avatarPosRef.current.y) < 2) return;
    avatarPosRef.current.x = safe.x;
    avatarPosRef.current.y = safe.y;
    avatarPosRef.current.path = [];
  }, [props.avatar.x, props.avatar.y]);

  // Resume canvas loop when modal overlay closes
  useEffect(() => {
    if (!props.pausedByModal) {
      resumeLoopRef.current?.();
    }
  }, [props.pausedByModal]);

  useImperativeHandle(ref, () => ({
    focusIsland(islandId: string) {
      const isl = ISLANDS.find((i) => i.id === islandId);
      if (isl) {
        cameraRef.current.targetX = isl.x;
        cameraRef.current.targetY = isl.y;
        cameraRef.current.zoom = Math.max(cameraRef.current.zoom, 0.92);
      }
    },
    resetOverview() {
      cameraRef.current.targetX = 0;
      cameraRef.current.targetY = -25;
      cameraRef.current.zoom = 0.72;
    },
    warpCompanionToAvatar() {
      companionPosRef.current.x = avatarPosRef.current.x - 26;
      companionPosRef.current.y = avatarPosRef.current.y - 18;
    },
    getCanvas() {
      return canvasRef.current;
    },
    zoomBy(factor: number) {
      cameraRef.current.zoom = Math.max(0.5, Math.min(2.1, cameraRef.current.zoom * factor));
    },
    focusAvatar() {
      cameraRef.current.targetX = avatarPosRef.current.x;
      cameraRef.current.targetY = avatarPosRef.current.y;
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || window.innerHeight;
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(320, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    const screenToWorld = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const cam = cameraRef.current;
      return {
        wx: (sx - rect.width / 2) / cam.zoom + cam.x,
        wy: (sy - rect.height / 2) / cam.zoom + cam.y,
        sx,
        sy,
      };
    };

    const getWhales = (timeSec: number) => {
      return [0, 1, 2, 3].map((idx) => {
        const angle = timeSec * 0.14 + (idx * Math.PI) / 2;
        const rx = 560;
        const ry = 350;
        const x = Math.cos(angle) * rx;
        const y = Math.sin(angle) * ry - 40;
        const nextIsland = ISLANDS[(idx + 1) % ISLANDS.length];
        return { id: `whale_${idx}`, x, y, dir: -Math.sin(angle), nextIslandId: nextIsland.id, nextIslandName: nextIsland.nameTh };
      });
    };

    const hitTest = (wx: number, wy: number, timeSec: number) => {
      const { characters } = propsRef.current;
      // 1. Check characters
      for (const ch of characters) {
        if (Math.hypot(wx - ch.x, wy - ch.y) <= 22) {
          return { kind: 'character' as const, character: ch, label: `${ch.name_th} · ${ch.title_th}` };
        }
      }
      // 2. Check whales
      for (const w of getWhales(timeSec)) {
        if (Math.hypot(wx - w.x, wy - w.y) <= 34) {
          return { kind: 'whale' as const, whale: w, label: `วาฬลอยฟ้า → ${w.nextIslandName}` };
        }
      }
      // 3. Check buildings
      for (const isl of ISLANDS) {
        for (const b of isl.buildings) {
          const bx = isl.x + b.rx;
          const by = isl.y + b.ry;
          if (Math.abs(wx - bx) <= b.w / 2 && Math.abs(wy - by) <= b.h / 2) {
            return { kind: 'building' as const, building: b, island: isl, label: `${b.nameTh} (${isl.nameTh})` };
          }
        }
      }
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        keysRef.current.add(e.key.toLowerCase());
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const clearInputs = () => {
      keysRef.current.clear();
      dragRef.current.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      dragRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        camStartX: cameraRef.current.targetX,
        camStartY: cameraRef.current.targetY,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const { wx, wy, sx, sy } = screenToWorld(e.clientX, e.clientY);
      if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
        if (propsRef.current.mode === 'free' || dragRef.current.moved) {
          cameraRef.current.targetX = dragRef.current.camStartX - dx / cameraRef.current.zoom;
          cameraRef.current.targetY = dragRef.current.camStartY - dy / cameraRef.current.zoom;
        }
      }
      const hit = hitTest(wx, wy, performance.now() / 1000);
      hoverLabelRef.current = hit ? { text: hit.label, sx, sy } : null;
      canvas.style.cursor = hit ? 'pointer' : dragRef.current.active ? 'grabbing' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = dragRef.current.active && !dragRef.current.moved;
      dragRef.current.active = false;
      if (!wasClick || propsRef.current.photoMode) return;
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      const hit = hitTest(wx, wy, performance.now() / 1000);
      if (hit?.kind === 'character') {
        propsRef.current.onSelectCharacter(hit.character);
        return;
      }
      if (hit?.kind === 'building') {
        propsRef.current.onSelectBuilding(hit.building.actionPanel, hit.building.subTab);
        return;
      }
      if (hit?.kind === 'whale') {
        propsRef.current.onBoardWhale(hit.whale.nextIslandId);
        whaleToastRef.current = `กำลังล่องวาฬลอยฟ้าสู่ ${hit.whale.nextIslandName}`;
        setTimeout(() => {
          whaleToastRef.current = null;
        }, 2500);
        return;
      }
      if (propsRef.current.mode === 'avatar') {
        const feet = { x: avatarPosRef.current.x, y: avatarPosRef.current.y + FEET_OFFSET };
        avatarPosRef.current.path = planPath(WALK_MAP, feet, { x: wx, y: wy });
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const nextZoom = cameraRef.current.zoom * (e.deltaY > 0 ? 0.9 : 1.1);
      cameraRef.current.zoom = Math.max(0.5, Math.min(2.1, nextZoom));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    let rafId = 0;
    let lastTime = performance.now();
    let isRunning = true;

    const findNearestIslandId = (x: number, y: number) => {
      let bestId = ISLANDS[0].id;
      let bestDist = Infinity;
      for (const isl of ISLANDS) {
        const d = Math.hypot(x - isl.x, y - isl.y);
        if (d < bestDist) {
          bestDist = d;
          bestId = isl.id;
        }
      }
      return bestId;
    };

    const drawIsland = (isl: IslandDef, lampsLit: boolean, timeSec: number) => {
      const floatY = Math.sin(timeSec * 0.9 + isl.x * 0.01) * 3.5;
      const ix = isl.x;
      const iy = isl.y + floatY;
      const hw = isl.width / 2;
      const hh = isl.height / 2;

      // 2.5D rocky underside cliff
      ctx.fillStyle = '#6b676e';
      ctx.beginPath();
      ctx.moveTo(ix - hw + 18, iy + 8);
      ctx.lineTo(ix + hw - 18, iy + 8);
      ctx.lineTo(ix + hw * 0.52, iy + hh + 42);
      ctx.lineTo(ix, iy + hh + 62);
      ctx.lineTo(ix - hw * 0.52, iy + hh + 42);
      ctx.closePath();
      ctx.fill();

      // Subtle rock facets
      ctx.fillStyle = '#534f57';
      ctx.beginPath();
      ctx.moveTo(ix, iy + 18);
      ctx.lineTo(ix + hw - 18, iy + 8);
      ctx.lineTo(ix + hw * 0.52, iy + hh + 42);
      ctx.lineTo(ix, iy + hh + 62);
      ctx.closePath();
      ctx.fill();

      // Waterfall cascade on cliff edge
      ctx.fillStyle = 'rgba(147, 213, 245, 0.72)';
      const wfOffset = (timeSec * 28) % 12;
      ctx.fillRect(ix - hw * 0.3, iy + hh * 0.72, 12, 46);
      ctx.fillStyle = 'rgba(235, 249, 255, 0.78)';
      ctx.fillRect(ix - hw * 0.3 + 3, iy + hh * 0.74 + wfOffset, 4, 14);

      // Stone rim
      ctx.fillStyle = isl.palette.stone;
      ctx.beginPath();
      ctx.ellipse(ix, iy, hw, hh, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lush grassy plateau
      ctx.fillStyle = isl.palette.grass;
      ctx.beginPath();
      ctx.ellipse(ix, iy - 4, hw - 10, hh - 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cobblestone plaza cross-path
      ctx.fillStyle = 'rgba(244, 238, 224, 0.65)';
      ctx.fillRect(ix - hw * 0.65, iy - 12, hw * 1.3, 20);
      ctx.fillRect(ix - 12, iy - hh * 0.6, 24, hh * 1.2);

      // Perimeter pixel trees & blossom bushes (avoiding center plaza and buildings)
      const treeColor =
        isl.id === 'wonderland_whimsy'
          ? '#e879a8'
          : isl.id === 'jade_mist'
          ? '#3b7a57'
          : isl.id === 'nocturne_conservatory'
          ? '#475569'
          : '#4d8b55';
      const treeOffsets: Array<[number, number]> = [
        [-hw * 0.78, -hh * 0.2],
        [hw * 0.78, -hh * 0.15],
        [-hw * 0.68, hh * 0.42],
        [hw * 0.68, hh * 0.42],
      ];
      for (const [ox, oy] of treeOffsets) {
        const tx = ix + ox;
        const ty = iy + oy;
        ctx.fillStyle = '#5c3d2e';
        ctx.fillRect(tx - 2, ty - 2, 4, 10);
        ctx.fillStyle = treeColor;
        ctx.beginPath();
        ctx.arc(tx, ty - 8, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(tx - 5, ty - 14, 5, 4);
      }

      // Island title label
      ctx.font = '600 13px "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      if (!propsRef.current.hideLabels) {
        ctx.fillStyle = 'rgba(24, 24, 27, 0.88)';
        ctx.fillRect(ix - 98, iy + hh - 10, 196, 22);
        ctx.fillStyle = '#faf6ee';
        ctx.fillText(isl.nameTh, ix, iy + hh + 5);
      }

      // Pixel-art buildings
      for (const b of isl.buildings) {
        const bx = ix + b.rx - b.w / 2;
        const by = iy + b.ry - b.h / 2;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(bx + 4, by + b.h - 8, b.w, 10);

        // Building base walls
        ctx.fillStyle = isl.id === 'aetherion_citadel' ? '#f5f0e4' : '#ebe2d0';
        ctx.fillRect(bx, by + 16, b.w, b.h - 16);
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by + 16, b.w, b.h - 16);

        // Greek columns for citadel buildings
        if (isl.id === 'aetherion_citadel') {
          ctx.fillStyle = '#e7dfd0';
          for (let c = 6; c < b.w - 6; c += 14) {
            ctx.fillRect(bx + c, by + 20, 5, b.h - 22);
          }
        }

        // Distinct roof silhouette
        ctx.fillStyle = isl.palette.roof;
        ctx.beginPath();
        if (b.kind === 'observatory') {
          ctx.arc(bx + b.w / 2, by + 18, b.w / 2.2, Math.PI, 0);
        } else if (isl.id === 'jade_mist') {
          ctx.moveTo(bx - 10, by + 18);
          ctx.quadraticCurveTo(bx + b.w * 0.2, by + 10, bx + b.w / 2, by - 6);
          ctx.quadraticCurveTo(bx + b.w * 0.8, by + 10, bx + b.w + 10, by + 18);
        } else {
          ctx.moveTo(bx - 5, by + 18);
          ctx.lineTo(bx + b.w / 2, by - 4);
          ctx.lineTo(bx + b.w + 5, by + 18);
        }
        ctx.closePath();
        ctx.fill();

        if (isl.id === 'aetherion_citadel' && b.kind !== 'observatory') {
          ctx.strokeStyle = '#d4af37';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        if (b.kind === 'observatory') {
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bx + b.w / 2, by + 18 - b.w / 2.2);
          ctx.lineTo(bx + b.w / 2, by + 18);
          ctx.stroke();
        }

        // Progressive night windows
        ctx.fillStyle = lampsLit ? '#fcd34d' : '#7ea8c9';
        ctx.fillRect(bx + 12, by + 28, 12, 14);
        ctx.fillRect(bx + b.w - 24, by + 28, 12, 14);

        // Door
        ctx.fillStyle = '#5c3d2e';
        ctx.fillRect(bx + b.w / 2 - 8, by + b.h - 22, 16, 22);

        // Streetlamp beside building
        const lx = bx - 8;
        const ly = by + b.h - 6;
        ctx.fillStyle = '#334155';
        ctx.fillRect(lx, ly - 16, 3, 16);
        if (lampsLit) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
          ctx.beginPath();
          ctx.arc(lx + 1.5, ly - 17, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(lx - 1, ly - 19, 5, 5);
        }

        // Building caption
        ctx.font = '600 11px "Noto Sans Thai", sans-serif';
        ctx.fillStyle = 'rgba(24, 24, 27, 0.92)';
        if (!propsRef.current.hideLabels) ctx.fillText(b.nameTh, ix + b.rx, by - 9);
      }
    };

    const drawPixelSprite = (
      x: number,
      y: number,
      bodyColor: string,
      hairColor: string,
      label: string,
      walkPhase: number,
      trait?: AvatarState['fantasyTrait'],
      isAvatar = false
    ) => {
      const bob = Math.abs(Math.sin(walkPhase)) * 3;
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y + 12, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fantasy wings/tail
      if (trait === 'celestial_wings') {
        ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
        ctx.beginPath();
        ctx.ellipse(x - 10, y - 4 - bob, 7, 11, -0.35, 0, Math.PI * 2);
        ctx.ellipse(x + 10, y - 4 - bob, 7, 11, 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (trait === 'fox_tail') {
        ctx.fillStyle = '#d97757';
        ctx.beginPath();
        ctx.ellipse(x - 10, y + 4 - bob, 8, 4, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Body cloak/tunic
      ctx.fillStyle = bodyColor;
      ctx.fillRect(x - 7, y - 4 - bob, 14, 14);
      // Head
      ctx.fillStyle = isAvatar ? propsRef.current.avatar.skinColor : '#f5d0b5';
      ctx.fillRect(x - 6, y - 16 - bob, 12, 12);
      // Hair
      ctx.fillStyle = hairColor;
      ctx.fillRect(x - 7, y - 18 - bob, 14, 6);
      // Eyes
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - 3, y - 10 - bob, 2, 2);
      ctx.fillRect(x + 2, y - 10 - bob, 2, 2);

      if (trait === 'crystal_horns') {
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(x - 6, y - 22 - bob, 3, 5);
        ctx.fillRect(x + 3, y - 22 - bob, 3, 5);
      } else if (trait === 'elf_ears') {
        ctx.fillStyle = isAvatar ? propsRef.current.avatar.skinColor : '#f5d0b5';
        ctx.fillRect(x - 9, y - 12 - bob, 3, 3);
        ctx.fillRect(x + 6, y - 12 - bob, 3, 3);
      }

      ctx.font = '600 11px "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isAvatar ? '#fef3c7' : '#ffffff';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 3;
      if (!propsRef.current.hideLabels) {
        ctx.strokeText(label, x, y - 24 - bob);
        ctx.fillText(label, x, y - 24 - bob);
      }
    };

    const frame = (now: number) => {
      rafId = 0;
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      const timeSec = now / 1000;

      const { mode, simMinutes, weather, avatar, companion, characters, guidedTarget, pausedByModal } = propsRef.current;

      // Avatar movement in Avatar Mode
      if (mode === 'avatar' && !pausedByModal) {
        let dx = 0;
        let dy = 0;
        if (keysRef.current.has('w') || keysRef.current.has('arrowup')) dy -= 1;
        if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) dy += 1;
        if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) dx -= 1;
        if (keysRef.current.has('d') || keysRef.current.has('arrowright')) dx += 1;

        const avatarPos = avatarPosRef.current;
        const moveFeet = (mx: number, my: number) => {
          const next = stepOnWalkable(WALK_MAP, { x: avatarPos.x, y: avatarPos.y + FEET_OFFSET }, mx, my);
          avatarPos.x = next.x;
          avatarPos.y = next.y - FEET_OFFSET;
          avatarPos.walkPhase += dt * 11;
        };
        const reportPosition = () => {
          const x = Math.round(avatarPos.x);
          const y = Math.round(avatarPos.y);
          propsRef.current.onAvatarMoveEnd(x, y, findNearestIslandId(x, y));
        };

        if (dx !== 0 || dy !== 0) {
          avatarPos.path = [];
          avatarPos.keyWalking = true;
          const len = Math.hypot(dx, dy);
          moveFeet((dx / len) * 165 * dt, (dy / len) * 165 * dt);
        } else if (avatarPos.keyWalking) {
          avatarPos.keyWalking = false;
          reportPosition();
        } else if (avatarPos.path.length) {
          const tx = avatarPos.path[0].x - avatarPos.x;
          const ty = avatarPos.path[0].y - (avatarPos.y + FEET_OFFSET);
          const dist = Math.hypot(tx, ty);
          if (dist < 4) {
            avatarPos.path.shift();
            if (!avatarPos.path.length) reportPosition();
          } else {
            const stride = Math.min(dist, 155 * dt);
            moveFeet((tx / dist) * stride, (ty / dist) * stride);
          }
        }
        // Smooth camera follow in Avatar mode when not dragging
        if (!dragRef.current.active) {
          cameraRef.current.targetX = avatarPosRef.current.x;
          cameraRef.current.targetY = avatarPosRef.current.y;
        }
      }

      // Smooth camera damping
      cameraRef.current.x += (cameraRef.current.targetX - cameraRef.current.x) * Math.min(1, dt * 8);
      cameraRef.current.y += (cameraRef.current.targetY - cameraRef.current.y) * Math.min(1, dt * 8);

      // Companion smoothly follows avatar
      const cTargetX = avatarPosRef.current.x - 28;
      const cTargetY = avatarPosRef.current.y - 16;
      companionPosRef.current.x += (cTargetX - companionPosRef.current.x) * Math.min(1, dt * 3.5);
      companionPosRef.current.y += (cTargetY - companionPosRef.current.y) * Math.min(1, dt * 3.5);
      companionPosRef.current.bob = Math.sin(timeSec * 3.4) * 5;

      // --- Render ---
      const sky = getSkyPalette(simMinutes, weather);
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, sky.top);
      grad.addColorStop(1, sky.bottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Soft drifting storybook clouds in sky
      ctx.fillStyle = sky.darkness > 0.4 ? 'rgba(203, 213, 225, 0.14)' : 'rgba(255, 252, 245, 0.55)';
      for (let c = 0; c < 6; c++) {
        const cxCloud = ((c * 290 + timeSec * (6 + c)) % (width + 240)) - 120;
        const cyCloud = 65 + (c % 3) * 110;
        ctx.fillRect(cxCloud, cyCloud, 92, 16);
        ctx.fillRect(cxCloud + 14, cyCloud - 10, 58, 12);
        ctx.fillRect(cxCloud + 28, cyCloud - 16, 28, 8);
      }

      // Stars & Aurora at night or aurora weather
      if (sky.darkness > 0.35 || weather === 'aurora') {
        ctx.fillStyle = 'rgba(255, 255, 240, 0.75)';
        for (let s = 0; s < 48; s++) {
          const sx = ((s * 173 + timeSec * 2) % width);
          const sy = ((s * 97) % (height * 0.65));
          const tw = 1 + Math.sin(timeSec * 2 + s) * 0.6;
          ctx.fillRect(sx, sy, tw * 1.8, tw * 1.8);
        }
      }
      if (weather === 'aurora' || sky.darkness > 0.5) {
        const aurGrad = ctx.createLinearGradient(0, 40, width, 240);
        aurGrad.addColorStop(0, 'rgba(52, 211, 153, 0.12)');
        aurGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.16)');
        aurGrad.addColorStop(1, 'rgba(192, 132, 252, 0.12)');
        ctx.fillStyle = aurGrad;
        ctx.beginPath();
        ctx.moveTo(0, 90 + Math.sin(timeSec * 0.6) * 20);
        ctx.bezierCurveTo(width * 0.35, 30, width * 0.65, 170, width, 70);
        ctx.lineTo(width, 220);
        ctx.lineTo(0, 220);
        ctx.closePath();
        ctx.fill();
      }

      // World space transform
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(cameraRef.current.zoom, cameraRef.current.zoom);
      ctx.translate(-cameraRef.current.x, -cameraRef.current.y);

      // Stone bridges between islands
      ctx.strokeStyle = '#c4baa8';
      ctx.lineWidth = BRIDGE_HALF_WIDTH * 2;
      for (const [from, to] of BRIDGES) {
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        const mx = (from.x + to.x) / 2;
        const my = (from.y + to.y) / 2;
        ctx.fillStyle = '#475569';
        ctx.fillRect(mx - 3, my - 19, 6, 9);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(mx - 2, my - 22, 4, 4);
      }

      // Cargo Fish & Jellyfish (Cargo-only routes between piers)
      for (let f = 0; f < 5; f++) {
        const t = ((timeSec * 0.08 + f * 0.2) % 1);
        const fx = -350 + t * 820;
        const fy = 120 + Math.sin(timeSec * 2 + f) * 26;
        ctx.fillStyle = f % 2 === 0 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(196, 181, 253, 0.85)';
        ctx.beginPath();
        ctx.ellipse(fx, fy, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(fx - 12, fy - 3, 5, 6);
      }

      // Islands & Buildings
      const lampsLit = shouldStreetLampsBeLit(simMinutes, weather);
      for (const isl of ISLANDS) {
        drawIsland(isl, lampsLit, timeSec);
      }

      // Dotted companion guide path
      if (guidedTarget && !propsRef.current.photoMode) {
        ctx.save();
        ctx.setLineDash([7, 7]);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(avatarPosRef.current.x, avatarPosRef.current.y);
        ctx.lineTo(guidedTarget.x, guidedTarget.y);
        ctx.stroke();
        ctx.restore();
      }

      // NPCs on islands
      for (const ch of characters) {
        const wander = Math.sin(timeSec * 0.8 + ch.x) * 8;
        drawPixelSprite(
          ch.x + wander,
          ch.y,
          ch.sprite_color || '#64748b',
          ch.hair_color || '#1e293b',
          ch.name_th.split(' ')[0],
          0
        );
      }

      // Avatar
      const outfitDef = WARDROBE_OUTFITS.find((o) => o.id === avatar.outfitId);
      drawPixelSprite(
        avatarPosRef.current.x,
        avatarPosRef.current.y,
        outfitDef?.color || '#4c759a',
        avatar.hairColor,
        avatar.name,
        avatarPosRef.current.walkPhase,
        avatar.fantasyTrait,
        true
      );

      // Magical Companion (Lumi)
      const cx = companionPosRef.current.x;
      const cy = companionPosRef.current.y + companionPosRef.current.bob;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = companion.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = companion.accentColor;
      ctx.fillRect(cx - 8, cy - 3, 4, 4);
      ctx.fillRect(cx + 4, cy - 3, 4, 4);

      // 4 Flying Passenger Whales
      for (const w of getWhales(timeSec)) {
        const dir = w.dir >= 0 ? 1 : -1;
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.scale(dir, 1);
        // Luminous whale body
        ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 32, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(-28, 0);
        ctx.lineTo(-44, -10);
        ctx.lineTo(-40, 0);
        ctx.lineTo(-44, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.font = '500 10px "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e0f2fe';
        if (!propsRef.current.hideLabels) ctx.fillText('วาฬโดยสาร', w.x, w.y - 18);
      }

      ctx.restore();

      // Weather particles (Zero-GC ring buffer)
      if (
        weather === 'rain' ||
        weather === 'thunderstorm' ||
        weather === 'snow' ||
        weather === 'petal_rain' ||
        weather === 'golden_light' ||
        weather === 'fog'
      ) {
        const pList = particlesRef.current;
        for (let i = 0; i < pList.length; i++) {
          const p = pList[i];
          const speedMult = weather === 'rain' || weather === 'thunderstorm' ? 4.5 : weather === 'fog' ? 0.3 : 1.0;
          p.x += p.vx * dt * speedMult;
          p.y += p.vy * dt * speedMult;
          if (p.y > height + 10) {
            p.y = -10;
            p.x = (p.x + width * 1.3) % width;
          }
          if (p.x < -20) p.x = width + 10;
          if (p.x > width + 20) p.x = -10;

          if (weather === 'rain' || weather === 'thunderstorm') {
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - 4, p.y + 12);
            ctx.stroke();
          } else if (weather === 'petal_rain') {
            ctx.fillStyle = 'rgba(249, 168, 212, 0.85)';
            ctx.beginPath();
            ctx.ellipse(p.x + Math.sin(timeSec * 2 + p.phase) * 8, p.y, 4, 2.5, p.phase, 0, Math.PI * 2);
            ctx.fill();
          } else if (weather === 'golden_light') {
            ctx.fillStyle = 'rgba(253, 224, 71, 0.7)';
            ctx.fillRect(p.x, p.y, 3, 3);
          } else if (weather === 'fog') {
            ctx.fillStyle = 'rgba(241, 245, 249, 0.14)';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Hover tooltip in canvas
      if (hoverLabelRef.current && !propsRef.current.photoMode) {
        const { text, sx, sy } = hoverLabelRef.current;
        ctx.font = '600 12px "Noto Sans Thai", sans-serif';
        const tw = ctx.measureText(text).width + 20;
        const bx = Math.min(width - tw - 12, Math.max(12, sx + 12));
        const by = Math.max(12, sy - 34);
        ctx.fillStyle = 'rgba(24, 24, 27, 0.9)';
        ctx.fillRect(bx, by, tw, 24);
        ctx.fillStyle = '#faf6ee';
        ctx.textAlign = 'left';
        ctx.fillText(text, bx + 10, by + 16);
      }

      if (whaleToastRef.current && !propsRef.current.photoMode) {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
        ctx.fillRect(width / 2 - 160, 82, 320, 32);
        ctx.fillStyle = '#fef3c7';
        ctx.textAlign = 'center';
        ctx.font = '600 13px "Noto Sans Thai", sans-serif';
        ctx.fillText(whaleToastRef.current, width / 2, 102);
      }

      if (isRunning && !propsRef.current.pausedByModal) {
        rafId = requestAnimationFrame(frame);
      }
    };

    resumeLoopRef.current = () => {
      if (!isRunning || rafId !== 0) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      isRunning = false;
      resumeLoopRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="world-canvas"
        aria-label="แผนที่หมู่เกาะลอยฟ้า 2.5D"
        className="pixel-canvas block h-full w-full touch-none"
      />
    </div>
  );
});

WorldCanvas.displayName = 'WorldCanvas';
