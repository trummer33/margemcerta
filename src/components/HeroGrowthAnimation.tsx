'use client';

import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

const NODES = [
  { cx: 120, cy: 188, r: 5.5, progress: 0.12 },
  { cx: 200, cy: 202, r: 5.5, progress: 0.25 },
  { cx: 280, cy: 142, r: 5.5, progress: 0.39 },
  { cx: 360, cy: 156, r: 5.5, progress: 0.51 },
  { cx: 520, cy: 76, r: 5.5, progress: 0.76 },
  { cx: 600, cy: 110, r: 5.5, progress: 0.88 },
  { cx: 680, cy: 38, r: 6.5, progress: 1.0 },
];

const MONTHS = [
  { label: 'Jan', x: 40 },
  { label: 'Fev', x: 120 },
  { label: 'Mar', x: 200 },
  { label: 'Abr', x: 280 },
  { label: 'Mai', x: 360 },
  { label: 'Jun', x: 440 },
  { label: 'Jul', x: 520 },
  { label: 'Ago', x: 600 },
  { label: 'Set', x: 680 },
];

const LINE_D =
  'M 40,232 C 72,202 92,188 120,188 C 148,188 168,208 200,202 C 232,196 250,142 280,142 C 310,142 330,162 360,156 C 390,150 412,126 440,104 C 468,82 490,74 520,76 C 550,78 570,116 600,110 C 630,104 656,74 680,38';

const AREA_D = `${LINE_D} L 680,255 L 40,255 Z`;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Gráfico animado em 60fps com loop contínuo inspirado no exemplo do usuário:
 * curva azul brilhante, preenchimento sincronizado, nós com pop-in e halo pulsante no pico.
 */
export function HeroGrowthAnimation() {
  const prefersReducedMotion = useReducedMotion();
  const lineRef = useRef<SVGPathElement | null>(null);
  const areaRef = useRef<SVGPathElement | null>(null);
  const revealRectRef = useRef<SVGRectElement | null>(null);
  const peakPulseRef = useRef<SVGCircleElement | null>(null);
  const nodeRefs = useRef<Array<SVGCircleElement | null>>([]);

  useEffect(() => {
    const linePath = lineRef.current;
    const areaPath = areaRef.current;
    const revealRect = revealRectRef.current;
    const peakPulse = peakPulseRef.current;
    if (!linePath || !areaPath || !revealRect || !peakPulse) return;

    const totalLength = linePath.getTotalLength();
    const startX = 40;
    const chartWidth = 640;

    const showFinalFrame = () => {
      linePath.style.strokeDasharray = `${totalLength}`;
      linePath.style.strokeDashoffset = '0';
      linePath.style.opacity = '1';
      revealRect.setAttribute('width', `${chartWidth}`);
      areaPath.style.opacity = '1';
      peakPulse.style.opacity = '0.25';
      nodeRefs.current.forEach((el) => {
        if (!el) return;
        el.style.opacity = '1';
        el.style.transform = 'scale(1)';
      });
    };
    if (prefersReducedMotion) {
      showFinalFrame();
      return;
    }

    linePath.style.strokeDasharray = `${totalLength}`;
    linePath.style.strokeDashoffset = `${totalLength}`;

    const DRAW_DURATION = 2600;
    const HOLD_DURATION = 2100;
    const FADE_DURATION = 700;
    const PAUSE_DURATION = 300;
    const LOOP_DURATION =
      DRAW_DURATION + HOLD_DURATION + FADE_DURATION + PAUSE_DURATION;

    let startTime: number | null = null;
    let rafId = 0;
    const mobile = window.matchMedia('(max-width: 767px)').matches;
    let finished = false;
    let inView = true;

    const animate = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      if (mobile && timestamp - startTime >= DRAW_DURATION) {
        showFinalFrame();
        finished = true;
        rafId = 0;
        return;
      }
      const elapsed = (timestamp - startTime) % LOOP_DURATION;

      if (elapsed < DRAW_DURATION) {
        const rawT = elapsed / DRAW_DURATION;
        const eased = easeOutCubic(rawT);

        linePath.style.opacity = '1';
        linePath.style.strokeDashoffset = `${totalLength * (1 - eased)}`;

        const revealW = Math.max(0, chartWidth * eased);
        revealRect.setAttribute('width', `${revealW}`);
        areaPath.style.opacity = `${Math.min(1, rawT * 1.4)}`;

        NODES.forEach((node, idx) => {
          const el = nodeRefs.current[idx];
          if (!el) return;
          const nodeXRatio = (node.cx - startX) / chartWidth;
          const localT = (eased - (nodeXRatio - 0.04)) / 0.14;
          if (localT <= 0) {
            el.style.opacity = '0';
            el.style.transform = 'scale(0)';
          } else if (localT >= 1) {
            el.style.opacity = '1';
            el.style.transform = 'scale(1)';
          } else {
            const s = 1 + Math.sin(localT * Math.PI) * 0.18;
            el.style.opacity = `${Math.min(1, localT * 1.5)}`;
            el.style.transform = `scale(${localT * s})`;
          }
        });

        peakPulse.style.opacity = '0';
        peakPulse.style.transform = 'scale(1)';
      } else if (elapsed < DRAW_DURATION + HOLD_DURATION) {
        const holdT = (elapsed - DRAW_DURATION) / HOLD_DURATION;

        linePath.style.opacity = '1';
        linePath.style.strokeDashoffset = '0';
        revealRect.setAttribute('width', `${chartWidth}`);
        areaPath.style.opacity = '1';

        nodeRefs.current.forEach((el) => {
          if (!el) return;
          el.style.opacity = '1';
          el.style.transform = 'scale(1)';
        });

        const pulseCycle = (holdT * 1.6) % 1;
        const pEased = easeOutCubic(pulseCycle);
        peakPulse.style.transform = `scale(${1 + pEased * 2.5})`;
        peakPulse.style.opacity = `${(1 - pEased) * 0.48}`;
      } else if (elapsed < DRAW_DURATION + HOLD_DURATION + FADE_DURATION) {
        const fadeT =
          (elapsed - DRAW_DURATION - HOLD_DURATION) / FADE_DURATION;
        const alpha = 1 - easeInOutQuad(fadeT);

        linePath.style.opacity = `${alpha}`;
        areaPath.style.opacity = `${alpha}`;
        peakPulse.style.opacity = '0';

        nodeRefs.current.forEach((el) => {
          if (!el) return;
          el.style.opacity = `${alpha}`;
          el.style.transform = `scale(${0.85 + alpha * 0.15})`;
        });
      } else {
        linePath.style.opacity = '0';
        linePath.style.strokeDashoffset = `${totalLength}`;
        areaPath.style.opacity = '0';
        revealRect.setAttribute('width', '0');
        peakPulse.style.opacity = '0';

        nodeRefs.current.forEach((el) => {
          if (!el) return;
          el.style.opacity = '0';
          el.style.transform = 'scale(0)';
        });
      }

      rafId = requestAnimationFrame(animate);
    };

    const syncAnimation = () => {
      if (!inView || document.hidden) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
        startTime = null;
      } else if (!rafId && !finished) {
        rafId = requestAnimationFrame(animate);
      }
    };
    const svg = linePath.closest('svg');
    const observer = typeof IntersectionObserver === 'function' && svg ? new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; syncAnimation(); }) : null;
    if (observer && svg) observer.observe(svg);
    document.addEventListener('visibilitychange', syncAnimation);
    syncAnimation();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', syncAnimation);
    };
  }, [prefersReducedMotion]);

  return (
    <div className="glass-card-ios relative mx-auto w-full max-w-4xl p-5 text-left sm:p-9">
      {/* Subtle internal glass highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-white/25"
      />

      <div className="mb-4 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-xl font-bold leading-snug tracking-tight text-[#1D1D1F] sm:text-2xl md:text-[1.75rem] dark:text-[#F5F5F7]">
          Com a{' '}
          <span className="font-brand inline-block bg-gradient-to-br from-[#10B981] to-[#059669] bg-clip-text font-extrabold uppercase tracking-wider text-transparent drop-shadow-[0_2px_10px_rgba(16,185,129,0.22)] dark:from-[#34D399] dark:to-[#10B981]">
            MARGEM CERTA
          </span>,{' '}
          acompanhe a evolução da sua margem
        </h2>

        <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#16A34A]/10 px-3 py-1 text-xs font-semibold tabular-nums text-[#16A34A] dark:bg-[#30D158]/15 dark:text-[#30D158]">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#16A34A] dark:bg-[#30D158]" />
          Exemplo ilustrativo
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 720 300"
          className="block h-auto w-full overflow-visible"
          role="img"
          aria-label="Gráfico ilustrativo de evolução de margem de janeiro a setembro, sem dados reais"
        >
          <defs>
            <linearGradient
              id="heroLineGradient"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="50%" stopColor="#0071E3" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>

            <linearGradient
              id="heroAreaGradient"
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.30" />
              <stop offset="65%" stopColor="#60A5FA" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
            </linearGradient>

            <filter
              id="heroLineGlow"
              x="-10%"
              y="-20%"
              width="120%"
              height="140%"
            >
              <feDropShadow
                dx="0"
                dy="6"
                stdDeviation="6"
                floodColor="#2563EB"
                floodOpacity="0.28"
              />
            </filter>

            <clipPath id="heroAreaReveal">
              <rect
                ref={revealRectRef}
                x="40"
                y="0"
                width="0"
                height="260"
              />
            </clipPath>
          </defs>

          {/* Subtle dashed horizontal gridlines */}
          <g className="stroke-[#3B82F6]/15 dark:stroke-white/10">
            {[45, 98, 150, 202, 255].map((y) => (
              <line
                key={y}
                x1="40"
                y1={y}
                x2="680"
                y2={y}
                strokeWidth="1"
                strokeDasharray="4 6"
              />
            ))}
          </g>

          {/* Gradient Area Fill */}
          <path
            ref={areaRef}
            d={AREA_D}
            fill="url(#heroAreaGradient)"
            clipPath="url(#heroAreaReveal)"
            style={{ opacity: 0 }}
          />

          {/* Main Blue Growth Curve */}
          <path
            ref={lineRef}
            d={LINE_D}
            fill="none"
            stroke="url(#heroLineGradient)"
            strokeWidth="3.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#heroLineGlow)"
          />

          {/* Pulsing Peak Halo */}
          <circle
            ref={peakPulseRef}
            cx="680"
            cy="38"
            r="7.5"
            fill="#3B82F6"
            style={{
              opacity: 0,
              transformBox: 'fill-box',
              transformOrigin: 'center',
            }}
          />

          {/* Pop-in Data Nodes */}
          <g>
            {NODES.map((node, idx) => (
              <circle
                key={`${node.cx}-${node.cy}`}
                ref={(el) => {
                  nodeRefs.current[idx] = el;
                }}
                cx={node.cx}
                cy={node.cy}
                r={node.r}
                className="fill-[#2563EB] stroke-white dark:fill-[#0A84FF] dark:stroke-[#1C1C1E]"
                strokeWidth="3"
                style={{
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  opacity: 0,
                  transform: 'scale(0)',
                }}
              />
            ))}
          </g>

          {/* Month Labels */}
          <g>
            {MONTHS.map((m) => (
              <text
                key={m.label}
                x={m.x}
                y="282"
                textAnchor="middle"
                className="select-none fill-zinc-500 text-[12px] font-medium dark:fill-zinc-400"
              >
                {m.label}
              </text>
            ))}
          </g>
        </svg>
      </div>
    </div>
  );
}
