import React from 'react';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Compass,
  CornerUpLeft,
  CornerUpRight,
  DoorOpen,
  Footprints,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import { ComputedRoute, ManoeuvreKind, RouteStep } from '../utils/pathfinding';

interface NavigationBannerProps {
  route: ComputedRoute;
  activeStepIndex: number;
  onSelectStep: (step: RouteStep, index: number) => void;
  onCloseRoute: () => void;
  lightingMode: 'day' | 'dusk';
}

export function renderManoeuvreIcon(kind: ManoeuvreKind, className = 'w-5 h-5') {
  switch (kind) {
    case 'turn-left':
    case 'slight-left':
      return <CornerUpLeft className={className} />;
    case 'turn-right':
    case 'slight-right':
      return <CornerUpRight className={className} />;
    case 'enter':
      return <DoorOpen className={className} />;
    case 'arrive':
      return <MapPin className={className} />;
    case 'head':
      return <Compass className={className} />;
    case 'elevator':
    case 'stairs':
      return <Navigation className={className} />;
    case 'straight':
    default:
      return <ArrowUp className={className} />;
  }
}

export const NavigationBanner: React.FC<NavigationBannerProps> = ({
  route,
  activeStepIndex,
  onSelectStep,
  onCloseRoute,
  lightingMode,
}) => {
  const isDusk = lightingMode === 'dusk';
  const clampedIdx = Math.max(0, Math.min(activeStepIndex, route.steps.length - 1));
  const currentStep = route.steps[clampedIdx];
  const nextStep = route.steps[clampedIdx + 1];

  if (!currentStep) return null;

  return (
    <div
      aria-label="Turn-by-turn directions"
      className="w-[min(360px,calc(100vw-2rem))] rounded-2xl overflow-hidden shadow-xl border border-emerald-700/30 pointer-events-auto"
    >
      {/* Primary Google Maps-inspired green/slate guidance banner */}
      <div className="bg-[#0F766E] text-white px-4 py-3.5 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
          {renderManoeuvreIcon(currentStep.kind, 'w-6 h-6 text-white')}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wide text-emerald-100 tabular-nums">
              Step {clampedIdx + 1} of {route.steps.length} · {currentStep.distanceMeters} m
            </span>
            <button
              type="button"
              onClick={onCloseRoute}
              aria-label="Exit navigation"
              className="p-1 -mr-1 rounded-md text-emerald-100 hover:text-white hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-sm font-bold leading-snug mt-0.5">
            {currentStep.instruction}
          </div>
          <div className="text-xs text-emerald-50/90 mt-0.5 truncate">
            {currentStep.detail}
          </div>
        </div>
      </div>

      {/* Next step preview strip */}
      {nextStep && (
        <button
          type="button"
          onClick={() => onSelectStep(nextStep, clampedIdx + 1)}
          className="w-full bg-[#115E59] hover:bg-[#0D4F4B] text-emerald-50 px-4 py-2 text-left flex items-center gap-2 text-xs cursor-pointer transition-colors"
        >
          <span className="text-[11px] font-semibold text-emerald-200 shrink-0">Then</span>
          {renderManoeuvreIcon(nextStep.kind, 'w-3.5 h-3.5 shrink-0 text-emerald-100')}
          <span className="truncate flex-1 font-medium">{nextStep.instruction}</span>
        </button>
      )}

      {/* Footer summary + Prev/Next controls */}
      <div
        className={`px-3.5 py-2.5 flex items-center justify-between gap-2 border-t ${
          isDusk
            ? 'bg-slate-900/95 border-slate-800 text-slate-100'
            : 'bg-white/95 border-slate-200 text-slate-900'
        }`}
      >
        <div className="min-w-0">
          <div className="text-xs font-bold flex items-center gap-1.5 tabular-nums">
            <Footprints className="w-3.5 h-3.5 text-[#1A73E8] shrink-0" />
            <span className="text-[#0F766E] dark:text-emerald-400">
              {route.estimatedMinutes} min
            </span>
            <span className="text-slate-400">·</span>
            <span>{route.totalDistanceMeters} m</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
            Arrive {route.arrivalTimeLabel} · {route.destinationRoom.code}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={clampedIdx === 0}
            onClick={() => onSelectStep(route.steps[clampedIdx - 1], clampedIdx - 1)}
            aria-label="Previous step"
            className={`p-1.5 rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              isDusk
                ? 'border-slate-700 hover:bg-slate-800'
                : 'border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={clampedIdx >= route.steps.length - 1}
            onClick={() => onSelectStep(route.steps[clampedIdx + 1], clampedIdx + 1)}
            aria-label="Next step"
            className={`p-1.5 rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              isDusk
                ? 'border-slate-700 hover:bg-slate-800'
                : 'border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
