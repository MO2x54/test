import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Check,
  Circle,
  Eraser,
  Minus,
  PaintBucket,
  Paintbrush,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';
import { sound } from '../../lib/sound';
import type { DrawPoint, DrawStroke, DrawToolKind } from '../../types/game';

const LOGICAL_WIDTH = 800;
const LOGICAL_HEIGHT = 500;
const PAPER_COLOR = '#FAF9F6';

type ActiveCanvasTool = DrawToolKind | 'eraser';

const INK_PALETTE: { hex: string; label: string; isLight?: boolean }[] = [
  { hex: '#0F172A', label: 'أسود' },
  { hex: '#64748B', label: 'رمادي' },
  { hex: '#DC2626', label: 'أحمر' },
  { hex: '#EA580C', label: 'برتقالي' },
  { hex: '#F59E0B', label: 'أصفر', isLight: true },
  { hex: '#16A34A', label: 'أخضر' },
  { hex: '#06B6D4', label: 'سماوي' },
  { hex: '#2563EB', label: 'أزرق' },
  { hex: '#9333EA', label: 'بنفسجي' },
  { hex: '#EC4899', label: 'وردي' },
  { hex: '#78350F', label: 'بني' },
  { hex: '#FFFFFF', label: 'أبيض', isLight: true },
];

const BRUSH_SIZES: { value: number; label: string; dotPx: number }[] = [
  { value: 4, label: 'رفيع', dotPx: 6 },
  { value: 9, label: 'متوسط', dotPx: 11 },
  { value: 16, label: 'عريض', dotPx: 16 },
];

const TOOL_ITEMS: { id: ActiveCanvasTool; label: string; title: string }[] = [
  { id: 'freehand', label: 'فرشاة', title: 'فرشاة الرسم الحر' },
  { id: 'fill', label: 'تعبئة', title: 'دلو الملء باللون' },
  { id: 'line', label: 'خط', title: 'رسم خط مستقيم' },
  { id: 'rect', label: 'مستطيل', title: 'رسم مستطيل أو مربع' },
  { id: 'ellipse', label: 'دائرة', title: 'رسم دائرة أو شكل بيضاوي' },
  { id: 'eraser', label: 'ممحاة', title: 'ممحاة' },
];

interface DrawCanvasProps {
  strokes: DrawStroke[];
  canDraw: boolean;
  onSyncStrokes?: (strokes: DrawStroke[]) => void;
  compact?: boolean;
  fitContainer?: boolean;
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [Number.isNaN(r) ? 15 : r, Number.isNaN(g) ? 23 : g, Number.isNaN(b) ? 42 : b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [Number.isNaN(r) ? 15 : r, Number.isNaN(g) ? 23 : g, Number.isNaN(b) ? 42 : b];
  }
  return [15, 23, 42];
}

/**
 * Deterministic scanline flood fill on the fixed 800x500 logical canvas.
 * Includes a single-pixel anti-alias fringe pass so filled regions meet
 * curved strokes cleanly without white halos or bleeding through outlines.
 */
function applyFloodFill(
  ctx: CanvasRenderingContext2D,
  pt: DrawPoint,
  fillHex: string,
): boolean {
  const startX = Math.max(0, Math.min(LOGICAL_WIDTH - 1, Math.round(pt.x * (LOGICAL_WIDTH - 1))));
  const startY = Math.max(0, Math.min(LOGICAL_HEIGHT - 1, Math.round(pt.y * (LOGICAL_HEIGHT - 1))));
  const [fr, fg, fb] = parseHexColor(fillHex);

  const imageData = ctx.getImageData(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const data = imageData.data;
  const startIdx = (startY * LOGICAL_WIDTH + startX) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];

  // Skip no-op fills on already-identical color regions
  if (Math.abs(sr - fr) + Math.abs(sg - fg) + Math.abs(sb - fb) <= 12) {
    return false;
  }

  const totalPixels = LOGICAL_WIDTH * LOGICAL_HEIGHT;
  const visited = new Uint8Array(totalPixels);
  const tolerance = 46;

  const matchesTarget = (pixelPos: number): boolean => {
    const i = pixelPos * 4;
    return (
      Math.abs(data[i] - sr) <= tolerance &&
      Math.abs(data[i + 1] - sg) <= tolerance &&
      Math.abs(data[i + 2] - sb) <= tolerance
    );
  };

  // Iterative scanline stack storing (x, y) pairs
  const stack = new Int32Array(totalPixels * 2);
  let sp = 0;
  stack[sp++] = startX;
  stack[sp++] = startY;

  while (sp > 0) {
    const y = stack[--sp];
    const seedX = stack[--sp];
    const rowOffset = y * LOGICAL_WIDTH;

    if (visited[rowOffset + seedX] || !matchesTarget(rowOffset + seedX)) {
      continue;
    }

    let leftX = seedX;
    while (leftX > 0 && !visited[rowOffset + leftX - 1] && matchesTarget(rowOffset + leftX - 1)) {
      leftX--;
    }

    let rightX = seedX;
    while (
      rightX < LOGICAL_WIDTH - 1 &&
      !visited[rowOffset + rightX + 1] &&
      matchesTarget(rowOffset + rightX + 1)
    ) {
      rightX++;
    }

    let spanAbove = false;
    let spanBelow = false;

    for (let x = leftX; x <= rightX; x++) {
      const pos = rowOffset + x;
      visited[pos] = 1;
      const idx = pos * 4;
      data[idx] = fr;
      data[idx + 1] = fg;
      data[idx + 2] = fb;
      data[idx + 3] = 255;

      if (y > 0) {
        const upPos = pos - LOGICAL_WIDTH;
        const upMatches = !visited[upPos] && matchesTarget(upPos);
        if (!spanAbove && upMatches) {
          stack[sp++] = x;
          stack[sp++] = y - 1;
          spanAbove = true;
        } else if (spanAbove && !upMatches) {
          spanAbove = false;
        }
      }

      if (y < LOGICAL_HEIGHT - 1) {
        const downPos = pos + LOGICAL_WIDTH;
        const downMatches = !visited[downPos] && matchesTarget(downPos);
        if (!spanBelow && downMatches) {
          stack[sp++] = x;
          stack[sp++] = y + 1;
          spanBelow = true;
        } else if (spanBelow && !downMatches) {
          spanBelow = false;
        }
      }
    }
  }

  // 1px anti-alias fringe smoothing pass (non-expanding) so fill sits cleanly against stroke edges
  const fringeTolerance = 105;
  for (let y = 0; y < LOGICAL_HEIGHT; y++) {
    const rowOffset = y * LOGICAL_WIDTH;
    for (let x = 0; x < LOGICAL_WIDTH; x++) {
      const pos = rowOffset + x;
      if (visited[pos]) continue;
      const hasFilledNeighbor =
        (x > 0 && visited[pos - 1] === 1) ||
        (x < LOGICAL_WIDTH - 1 && visited[pos + 1] === 1) ||
        (y > 0 && visited[pos - LOGICAL_WIDTH] === 1) ||
        (y < LOGICAL_HEIGHT - 1 && visited[pos + LOGICAL_WIDTH] === 1);
      if (!hasFilledNeighbor) continue;

      const idx = pos * 4;
      if (
        Math.abs(data[idx] - sr) <= fringeTolerance &&
        Math.abs(data[idx + 1] - sg) <= fringeTolerance &&
        Math.abs(data[idx + 2] - sb) <= fringeTolerance
      ) {
        data[idx] = fr;
        data[idx + 1] = fg;
        data[idx + 2] = fb;
        data[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return true;
}

/**
 * Lightweight Ramer-Douglas-Peucker simplification so committed strokes
 * stay visually smooth while cutting Firebase Realtime Database payload size ~70%.
 */
function perpendicularDistance(pt: DrawPoint, a: DrawPoint, b: DrawPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(pt.x - a.x, pt.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
}

function simplifyPoints(points: DrawPoint[], epsilon = 0.0025): DrawPoint[] {
  if (points.length <= 3) return points;

  let maxDist = 0;
  let splitIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      splitIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = simplifyPoints(points.slice(0, splitIdx + 1), epsilon);
    const right = simplifyPoints(points.slice(splitIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [first, last];
}

function constrainShapePoint(
  start: DrawPoint,
  current: DrawPoint,
  tool: DrawToolKind,
): DrawPoint {
  const dxPx = (current.x - start.x) * LOGICAL_WIDTH;
  const dyPx = (current.y - start.y) * LOGICAL_HEIGHT;

  if (tool === 'line') {
    const dist = Math.hypot(dxPx, dyPx);
    if (dist === 0) return current;
    const snappedAngle = Math.round(Math.atan2(dyPx, dxPx) / (Math.PI / 4)) * (Math.PI / 4);
    const nextX = start.x + (Math.cos(snappedAngle) * dist) / LOGICAL_WIDTH;
    const nextY = start.y + (Math.sin(snappedAngle) * dist) / LOGICAL_HEIGHT;
    return {
      x: Math.round(Math.max(0, Math.min(1, nextX)) * 1000) / 1000,
      y: Math.round(Math.max(0, Math.min(1, nextY)) * 1000) / 1000,
    };
  }

  const side = Math.max(Math.abs(dxPx), Math.abs(dyPx));
  const nextX = start.x + ((dxPx < 0 ? -1 : 1) * side) / LOGICAL_WIDTH;
  const nextY = start.y + ((dyPx < 0 ? -1 : 1) * side) / LOGICAL_HEIGHT;
  return {
    x: Math.round(Math.max(0, Math.min(1, nextX)) * 1000) / 1000,
    y: Math.round(Math.max(0, Math.min(1, nextY)) * 1000) / 1000,
  };
}

function renderStroke(ctx: CanvasRenderingContext2D, stroke: DrawStroke) {
  const pts = stroke.points;
  if (!pts || pts.length === 0) return;

  const tool: DrawToolKind = stroke.tool ?? 'freehand';

  if (tool === 'fill') {
    applyFloodFill(ctx, pts[0], stroke.color);
    return;
  }

  const strokeColor = stroke.isEraser ? PAPER_COLOR : stroke.color;
  const strokeWidth = stroke.isEraser ? stroke.size * 2.2 : stroke.size;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = strokeWidth;

  if (tool === 'line') {
    const start = pts[0];
    const end = pts[pts.length - 1];
    const x1 = start.x * LOGICAL_WIDTH;
    const y1 = start.y * LOGICAL_HEIGHT;
    const x2 = end.x * LOGICAL_WIDTH;
    const y2 = end.y * LOGICAL_HEIGHT;
    if (Math.hypot(x2 - x1, y2 - y1) < 1) {
      ctx.beginPath();
      ctx.arc(x1, y1, strokeWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (tool === 'rect') {
    const start = pts[0];
    const end = pts[pts.length - 1];
    const x = Math.min(start.x, end.x) * LOGICAL_WIDTH;
    const y = Math.min(start.y, end.y) * LOGICAL_HEIGHT;
    const w = Math.abs(end.x - start.x) * LOGICAL_WIDTH;
    const h = Math.abs(end.y - start.y) * LOGICAL_HEIGHT;
    if (w < 1 && h < 1) {
      ctx.beginPath();
      ctx.arc(x, y, strokeWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (stroke.filled) {
      ctx.fillRect(x, y, w, h);
    } else {
      ctx.strokeRect(x, y, w, h);
    }
    ctx.restore();
    return;
  }

  if (tool === 'ellipse') {
    const start = pts[0];
    const end = pts[pts.length - 1];
    const cx = ((start.x + end.x) / 2) * LOGICAL_WIDTH;
    const cy = ((start.y + end.y) / 2) * LOGICAL_HEIGHT;
    const rx = (Math.abs(end.x - start.x) / 2) * LOGICAL_WIDTH;
    const ry = (Math.abs(end.y - start.y) / 2) * LOGICAL_HEIGHT;
    ctx.beginPath();
    if (rx < 1 && ry < 1) {
      ctx.arc(cx, cy, strokeWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
      if (stroke.filled) {
        ctx.fill();
      } else {
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  // Freehand / Eraser
  if (pts.length === 1) {
    const x = pts[0].x * LOGICAL_WIDTH;
    const y = pts[0].y * LOGICAL_HEIGHT;
    ctx.beginPath();
    ctx.arc(x, y, strokeWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x * LOGICAL_WIDTH, pts[0].y * LOGICAL_HEIGHT);

  if (pts.length === 2) {
    ctx.lineTo(pts[1].x * LOGICAL_WIDTH, pts[1].y * LOGICAL_HEIGHT);
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const cx = pts[i].x * LOGICAL_WIDTH;
      const cy = pts[i].y * LOGICAL_HEIGHT;
      const nx = pts[i + 1].x * LOGICAL_WIDTH;
      const ny = pts[i + 1].y * LOGICAL_HEIGHT;
      const midX = (cx + nx) / 2;
      const midY = (cy + ny) / 2;
      ctx.quadraticCurveTo(cx, cy, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x * LOGICAL_WIDTH, last.y * LOGICAL_HEIGHT);
  }

  ctx.stroke();
  ctx.restore();
}

function renderToolIcon(id: ActiveCanvasTool) {
  switch (id) {
    case 'freehand':
      return <Paintbrush className="w-4 h-4" />;
    case 'fill':
      return <PaintBucket className="w-4 h-4" />;
    case 'line':
      return <Minus className="w-4 h-4 -rotate-45" />;
    case 'rect':
      return <Square className="w-4 h-4" />;
    case 'ellipse':
      return <Circle className="w-4 h-4" />;
    case 'eraser':
      return <Eraser className="w-4 h-4" />;
  }
}

export function DrawCanvas({
  strokes,
  canDraw,
  onSyncStrokes,
  compact = false,
  fitContainer = false,
}: DrawCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [inkColor, setInkColor] = useState<string>(INK_PALETTE[0].hex);
  const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[1].value);
  const [activeTool, setActiveTool] = useState<ActiveCanvasTool>('freehand');
  const [shapeFilled, setShapeFilled] = useState<boolean>(false);

  const lastColorToolRef = useRef<DrawToolKind>('freehand');
  const committedStrokesRef = useRef<DrawStroke[]>(strokes);
  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const lastSyncTimeRef = useRef<number>(0);

  const getOffscreenCanvas = useCallback((): HTMLCanvasElement => {
    if (!offscreenCanvasRef.current) {
      const off = document.createElement('canvas');
      off.width = LOGICAL_WIDTH;
      off.height = LOGICAL_HEIGHT;
      offscreenCanvasRef.current = off;
    }
    return offscreenCanvasRef.current;
  }, []);

  const rebuildBaseLayer = useCallback(
    (baseStrokes: DrawStroke[]) => {
      const off = getOffscreenCanvas();
      const offCtx = off.getContext('2d', { willReadFrequently: true });
      if (!offCtx) return;

      offCtx.setTransform(1, 0, 0, 1, 0, 0);
      offCtx.fillStyle = PAPER_COLOR;
      offCtx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      for (const s of baseStrokes) {
        renderStroke(offCtx, s);
      }
    },
    [getOffscreenCanvas],
  );

  const blitToDisplay = useCallback(
    (active: DrawStroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = LOGICAL_WIDTH * dpr;
      const targetH = LOGICAL_HEIGHT * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const off = getOffscreenCanvas();
      ctx.drawImage(off, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      if (active) {
        renderStroke(ctx, active);
      }
    },
    [getOffscreenCanvas],
  );

  useEffect(() => {
    if (!activeStrokeRef.current) {
      committedStrokesRef.current = strokes;
      rebuildBaseLayer(strokes);
    }
    blitToDisplay(activeStrokeRef.current);
  }, [strokes, rebuildBaseLayer, blitToDisplay]);

  const getNormalizedPoint = (
    e: ReactPointerEvent<HTMLCanvasElement>,
  ): DrawPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const rawX = (e.clientX - rect.left) / rect.width;
    const rawY = (e.clientY - rect.top) / rect.height;
    const x = Math.round(Math.max(0, Math.min(1, rawX)) * 1000) / 1000;
    const y = Math.round(Math.max(0, Math.min(1, rawY)) * 1000) / 1000;
    return { x, y };
  };

  const handleSelectTool = (tool: ActiveCanvasTool) => {
    sound.click();
    setActiveTool(tool);
    if (tool !== 'eraser') {
      lastColorToolRef.current = tool;
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || compact) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const pt = getNormalizedPoint(e);
    if (!pt) return;

    // Bucket Fill executes immediately on tap/click
    if (activeTool === 'fill') {
      committedStrokesRef.current = strokes;
      rebuildBaseLayer(strokes);
      const off = getOffscreenCanvas();
      const offCtx = off.getContext('2d', { willReadFrequently: true });
      if (!offCtx) return;

      const didFill = applyFloodFill(offCtx, pt, inkColor);
      if (!didFill) return;

      sound.click();
      const fillStroke: DrawStroke = {
        id: `fl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        color: inkColor,
        size: 1,
        tool: 'fill',
        points: [pt],
      };
      const nextAll = [...committedStrokesRef.current, fillStroke];
      committedStrokesRef.current = nextAll;
      blitToDisplay(null);
      onSyncStrokes?.(nextAll);
      return;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture failures
    }

    activePointerIdRef.current = e.pointerId;
    committedStrokesRef.current = strokes;
    rebuildBaseLayer(strokes);

    const isEraserMode = activeTool === 'eraser';
    const isShapeMode =
      activeTool === 'line' || activeTool === 'rect' || activeTool === 'ellipse';
    const isFillableShape = activeTool === 'rect' || activeTool === 'ellipse';

    const newStroke: DrawStroke = {
      id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      color: inkColor,
      size: brushSize,
      ...(isShapeMode ? { tool: activeTool } : {}),
      ...(isFillableShape && shapeFilled ? { filled: true } : {}),
      ...(isEraserMode ? { isEraser: true } : {}),
      points: isShapeMode ? [pt, pt] : [pt],
    };

    activeStrokeRef.current = newStroke;
    lastSyncTimeRef.current = Date.now();
    blitToDisplay(newStroke);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || compact) return;
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return;

    const pt = getNormalizedPoint(e);
    if (!pt) return;

    const currentStroke = activeStrokeRef.current;
    const tool = currentStroke.tool ?? 'freehand';

    if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
      const startPt = currentStroke.points[0];
      const nextEnd = e.shiftKey ? constrainShapePoint(startPt, pt, tool) : pt;
      const prevEnd = currentStroke.points[1];
      if (prevEnd && prevEnd.x === nextEnd.x && prevEnd.y === nextEnd.y) return;

      currentStroke.points = [startPt, nextEnd];
      blitToDisplay(currentStroke);

      const now = Date.now();
      if (onSyncStrokes && now - lastSyncTimeRef.current >= 140) {
        lastSyncTimeRef.current = now;
        onSyncStrokes([
          ...committedStrokesRef.current,
          { ...currentStroke, points: [startPt, nextEnd] },
        ]);
      }
      return;
    }

    const pts = currentStroke.points;
    const prev = pts[pts.length - 1];
    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    // Skip micro-jitter (< ~0.0075 normalized distance) to keep payloads ultra-light
    if (dx * dx + dy * dy < 0.000056) return;

    pts.push(pt);
    blitToDisplay(currentStroke);

    // Stream live strokes every ~120ms so guessers watch strokes unfold smoothly
    const now = Date.now();
    if (onSyncStrokes && now - lastSyncTimeRef.current >= 120) {
      lastSyncTimeRef.current = now;
      onSyncStrokes([
        ...committedStrokesRef.current,
        { ...currentStroke, points: simplifyPoints(pts, 0.002) },
      ]);
    }
  };

  const finishStroke = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return;

    const raw = activeStrokeRef.current;
    const tool = raw.tool ?? 'freehand';
    const isShape = tool === 'line' || tool === 'rect' || tool === 'ellipse';
    const finished: DrawStroke = {
      ...raw,
      points: isShape
        ? [raw.points[0], raw.points[raw.points.length - 1]]
        : simplifyPoints(raw.points, 0.0025),
    };
    const nextAll = [...committedStrokesRef.current, finished];

    activeStrokeRef.current = null;
    activePointerIdRef.current = null;
    committedStrokesRef.current = nextAll;

    rebuildBaseLayer(nextAll);
    blitToDisplay(null);
    onSyncStrokes?.(nextAll);
  };

  const handleUndo = () => {
    if (!canDraw || strokes.length === 0) return;
    sound.click();
    const next = strokes.slice(0, -1);
    committedStrokesRef.current = next;
    rebuildBaseLayer(next);
    blitToDisplay(null);
    onSyncStrokes?.(next);
  };

  const handleClear = () => {
    if (!canDraw || strokes.length === 0) return;
    sound.click();
    committedStrokesRef.current = [];
    rebuildBaseLayer([]);
    blitToDisplay(null);
    onSyncStrokes?.([]);
  };

  const isFillableShapeSelected = activeTool === 'rect' || activeTool === 'ellipse';
  const isSizeRelevant =
    activeTool !== 'fill' && !(isFillableShapeSelected && shapeFilled);

  return (
    <div className={fitContainer ? 'w-full h-full flex items-center justify-center' : 'space-y-3'}>
      {/* Canvas Stage Frame */}
      <div
        className={
          fitContainer
            ? 'relative h-full max-w-full aspect-[16/10] rounded-2xl overflow-hidden border border-white/[0.14] bg-[#FAF9F6] shadow-md'
            : `relative rounded-3xl overflow-hidden border border-white/[0.12] bg-[#FAF9F6] shadow-inner ${
                compact ? 'max-w-lg mx-auto' : ''
              }`
        }
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          aria-label={canDraw ? 'لوحة الرسم التفاعلية' : 'معاينة لوحة الرسم'}
          className={`${
            fitContainer ? 'block w-full h-full' : 'block w-full aspect-[16/10]'
          } touch-none select-none ${
            canDraw && !compact && !fitContainer
              ? activeTool === 'fill'
                ? 'cursor-cell'
                : 'cursor-crosshair'
              : 'cursor-default'
          }`}
        />

        {!compact && strokes.length === 0 && !activeStrokeRef.current && (
          <div
            className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
              fitContainer ? 'p-2' : 'p-4'
            }`}
          >
            <span
              className={`${
                fitContainer ? 'text-xs' : 'text-sm'
              } font-medium text-slate-400/90 text-center`}
            >
              {canDraw
                ? 'ابدأ الرسم هنا بالماوس أو الإصبع...'
                : 'بانتظار أول خط من الرسام...'}
            </span>
          </div>
        )}
      </div>

      {/* Drawer-Only Controls */}
      {canDraw && !compact && !fitContainer && (
        <div className="rounded-2xl bg-[#15171E] border border-white/[0.08] p-3 sm:p-3.5 space-y-3">
          {/* Row 1: Drawing Tools + Quick Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div
              className="grid grid-cols-6 sm:flex sm:flex-wrap items-center gap-1.5"
              role="radiogroup"
              aria-label="أدوات الرسم"
            >
              {TOOL_ITEMS.map((item) => {
                const isActive = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    title={item.title}
                    onClick={() => handleSelectTool(item.id)}
                    className={`min-h-[44px] sm:min-h-[38px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#C81E2B] text-white font-bold shadow-sm'
                        : 'bg-[#0F1117] border border-white/[0.08] text-slate-200 hover:border-white/25'
                    }`}
                  >
                    {renderToolIcon(item.id)}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleUndo}
                disabled={strokes.length === 0}
                className="flex-1 sm:flex-none min-h-[38px] px-3 rounded-xl bg-[#0F1117] border border-white/[0.08] hover:border-white/25 disabled:opacity-40 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Undo2 className="w-4 h-4" />
                <span>تراجع</span>
              </button>

              <button
                type="button"
                onClick={handleClear}
                disabled={strokes.length === 0}
                className="flex-1 sm:flex-none min-h-[38px] px-3 rounded-xl bg-[#0F1117] border border-white/[0.08] hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-40 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>مسح الكل</span>
              </button>
            </div>
          </div>

          {/* Row 2: Color Palette + Brush Size / Shape Mode */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2.5 border-t border-white/[0.07]">
            {/* Color Palette */}
            <div
              className="flex items-center gap-1.5 flex-wrap"
              role="radiogroup"
              aria-label="اختيار اللون"
            >
              {INK_PALETTE.map((swatch) => {
                const active = activeTool !== 'eraser' && inkColor === swatch.hex;
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={swatch.label}
                    title={swatch.label}
                    onClick={() => {
                      sound.click();
                      if (activeTool === 'eraser') {
                        setActiveTool(lastColorToolRef.current);
                      }
                      setInkColor(swatch.hex);
                    }}
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                      active
                        ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#161F33] scale-105'
                        : swatch.hex === '#FFFFFF'
                          ? 'hover:scale-105 border border-slate-400/70'
                          : 'hover:scale-105 border border-white/20'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {active && (
                      <Check
                        className={`w-3.5 h-3.5 stroke-[3] ${
                          swatch.isLight ? 'text-slate-900' : 'text-white'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Brush Size & Shape Fill Mode Controls */}
            <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap shrink-0">
              {isFillableShapeSelected && (
                <div
                  className="inline-flex items-center p-0.5 rounded-xl bg-[#0F1117] border border-white/[0.08]"
                  role="radiogroup"
                  aria-label="نمط الشكل"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!shapeFilled}
                    onClick={() => {
                      sound.click();
                      setShapeFilled(false);
                    }}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      !shapeFilled
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-400/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    مفرّغ
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={shapeFilled}
                    onClick={() => {
                      sound.click();
                      setShapeFilled(true);
                    }}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      shapeFilled
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-400/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    مملوء
                  </button>
                </div>
              )}

              {activeTool === 'fill' ? (
                <span className="text-xs text-slate-400 px-1">
                  اضغط داخل أي مساحة لتلوينها بالكامل
                </span>
              ) : (
                <div
                  className={`flex items-center gap-1.5 transition-opacity ${
                    isSizeRelevant ? 'opacity-100' : 'opacity-45 pointer-events-none'
                  }`}
                  role="radiogroup"
                  aria-label="حجم الخط"
                >
                  {BRUSH_SIZES.map((sz) => {
                    const active = brushSize === sz.value;
                    return (
                      <button
                        key={sz.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          sound.click();
                          setBrushSize(sz.value);
                        }}
                        className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-amber-400/15 border border-amber-400 text-amber-200'
                            : 'bg-[#0F1117] border border-white/[0.08] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <span
                          className="rounded-full bg-current shrink-0"
                          style={{ width: sz.dotPx, height: sz.dotPx }}
                          aria-hidden="true"
                        />
                        <span>{sz.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
