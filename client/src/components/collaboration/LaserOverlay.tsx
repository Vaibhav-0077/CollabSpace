import React, { useCallback, useEffect, useRef } from 'react';
import { socketService } from '../../services/socketService';

export interface LaserPoint {
  x: number; // Scene world coordinate
  y: number; // Scene world coordinate
  color: string;
  timestamp: number;
  socketId: string;
}

// Global hook to allow local canvas events to append points directly with zero latency
type LaserListener = (point: LaserPoint) => void;
const laserListeners: Set<LaserListener> = new Set();

export const emitLocalLaserPoint = (x: number, y: number, color: string) => {
  const point: LaserPoint = {
    x,
    y,
    color,
    timestamp: Date.now(),
    socketId: 'local',
  };
  laserListeners.forEach((listener) => listener(point));
};

interface LaserOverlayProps {
  canvasVpt: number[];
  zoom: number;
}

const TRAIL_LIFETIME_MS = 1200; // Trail fades away cleanly over 1.2s

export const LaserOverlay: React.FC<LaserOverlayProps> = ({ canvasVpt, zoom }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<LaserPoint[]>([]);
  const isLoopRunningRef = useRef<boolean>(false);
  const rafIdRef = useRef<number | null>(null);
  const vptRef = useRef<number[]>(canvasVpt);
  const zoomRef = useRef<number>(zoom);
  const drawFrameRef = useRef<() => void>(() => {});

  // Draw one frame of all active laser trails using latest viewport transform
  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      isLoopRunningRef.current = false;
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      isLoopRunningRef.current = false;
      return;
    }

    const now = Date.now();
    // Retain only unexpired points
    pointsRef.current = pointsRef.current.filter(
      (pt) => now - pt.timestamp < TRAIL_LIFETIME_MS
    );

    const dpr = window.devicePixelRatio || 1;
    const cssWidth = canvas.clientWidth || window.innerWidth;
    const cssHeight = canvas.clientHeight || window.innerHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    if (pointsRef.current.length === 0) {
      isLoopRunningRef.current = false;
      return;
    }

    const vpt = vptRef.current;
    const scaleX = vpt && vpt.length >= 6 ? vpt[0] : zoomRef.current;
    const scaleY = vpt && vpt.length >= 6 ? vpt[3] : zoomRef.current;
    const transX = vpt && vpt.length >= 6 ? vpt[4] : 0;
    const transY = vpt && vpt.length >= 6 ? vpt[5] : 0;
    const toScreen = (x: number, y: number) => ({
      x: x * scaleX + transX,
      y: y * scaleY + transY,
    });

    // Group points by emitter (local or remote socketId)
    const groupedPoints: Record<string, LaserPoint[]> = {};
    for (const pt of pointsRef.current) {
      if (!groupedPoints[pt.socketId]) {
        groupedPoints[pt.socketId] = [];
      }
      groupedPoints[pt.socketId].push(pt);
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const group of Object.values(groupedPoints)) {
      if (group.length === 0) continue;
      const primaryColor = group[0].color || '#ef4444';

      // 1. Draw glowing fading segments
      for (let i = 0; i < group.length - 1; i++) {
        const p1 = group[i];
        const p2 = group[i + 1];

        // Skip discontinuous gaps between distinct strokes (> 300ms)
        if (p2.timestamp - p1.timestamp > 300) continue;

        const age = now - p2.timestamp;
        const progress = Math.min(1, Math.max(0, age / TRAIL_LIFETIME_MS));
        const alpha = 1 - progress;

        const s1 = toScreen(p1.x, p1.y);
        const s2 = toScreen(p2.x, p2.y);

        // Outer Neon Halo
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.shadowBlur = 12 * alpha;
        ctx.shadowColor = primaryColor;
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = Math.max(1.5, 6 * alpha);
        ctx.globalAlpha = alpha * 0.85;
        ctx.stroke();

        // Inner Bright Core
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, 2.2 * alpha);
        ctx.globalAlpha = alpha;
        ctx.stroke();
      }

      // 2. Draw intense glowing pointer dot at the head of the trail
      const head = group[group.length - 1];
      const headAge = now - head.timestamp;
      if (headAge < 600) {
        const headAlpha = 1 - headAge / 600;
        const headScreen = toScreen(head.x, head.y);

        // Outer Glow Pulse
        ctx.beginPath();
        ctx.arc(headScreen.x, headScreen.y, 8, 0, Math.PI * 2);
        ctx.shadowBlur = 18;
        ctx.shadowColor = primaryColor;
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = headAlpha * 0.7;
        ctx.fill();

        // Bright Hot Core
        ctx.beginPath();
        ctx.arc(headScreen.x, headScreen.y, 3.5, 0, Math.PI * 2);
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#ffffff';
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = headAlpha;
        ctx.fill();
      }
    }

    ctx.restore();
    rafIdRef.current = requestAnimationFrame(() => drawFrameRef.current());
  }, []);

  const startLoopIfNeeded = useCallback(() => {
    if (isLoopRunningRef.current) return;
    isLoopRunningRef.current = true;
    drawFrameRef.current();
  }, []);

  useEffect(() => {
    drawFrameRef.current = drawFrame;
  }, [drawFrame]);

  // Subscribe to local laser points
  useEffect(() => {
    const handleLocalPoint = (point: LaserPoint) => {
      pointsRef.current.push(point);
      startLoopIfNeeded();
    };

    laserListeners.add(handleLocalPoint);
    return () => {
      laserListeners.delete(handleLocalPoint);
    };
  }, [startLoopIfNeeded]);

  // Subscribe to remote laser points from socket
  useEffect(() => {
    socketService.onLaserPointer = (data) => {
      pointsRef.current.push({
        x: data.x,
        y: data.y,
        color: data.color || '#ef4444',
        timestamp: Date.now(),
        socketId: data.socketId,
      });
      startLoopIfNeeded();
    };

    return () => {
      socketService.onLaserPointer = undefined;
    };
  }, [startLoopIfNeeded]);

  // Handle canvas sizing cleanly inside workspace container for Retina / High-DPI & split windows
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;

    const handleResize = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = parent ? parent.clientWidth : window.innerWidth;
      const height = parent ? parent.clientHeight : window.innerHeight;
      if (width <= 0 || height <= 0) return;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    handleResize();
    let resizeObserver: ResizeObserver | null = null;
    if (parent && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(parent);
    }
    window.addEventListener('resize', handleResize);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    };
  }, []);

  // Keep viewportTransform & zoom synced into refs without restarting active animation loops
  useEffect(() => {
    vptRef.current = canvasVpt;
    zoomRef.current = zoom;
    if (pointsRef.current.length > 0) {
      startLoopIfNeeded();
    }
  }, [canvasVpt, zoom, startLoopIfNeeded]);

  return (
    <canvas
      ref={canvasRef}
      className="laser-overlay-canvas"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 18,
      }}
    />
  );
};

