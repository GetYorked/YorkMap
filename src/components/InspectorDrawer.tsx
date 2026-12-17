import React from 'react';
import {
  Accessibility,
  ArrowRight,
  Bus,
  Calendar,
  CarFront,
  Compass,
  Crosshair,
  DoorOpen,
  Layers,
  LocateFixed,
  Navigation,
  QrCode,
  TrainFront,
  Truck,
  X,
} from 'lucide-react';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_EVENTS,
  CAMPUS_ORIGIN_PRESETS,
  CampusBuilding,
  CampusRoom,
  DROP_OFF_ZONES,
  DropOffCategory,
  DropOffZone,
  findRoomById,
  getAllRooms,
  LIVE_LOCATION_PRESETS,
} from '../data/campusData';
import {
  ComputedRoute,
  findNearestDropOffForBuilding,
  RouteStep,
} from '../utils/pathfinding';
import { renderManoeuvreIcon } from './NavigationBanner';
import { QrShareTarget } from './QrShareModal';

export type DrawerTab = 'building' | 'route' | 'dropoff' | 'events';

interface InspectorDrawerProps {
  open: boolean;
  tab: DrawerTab;
  onChangeTab: (tab: DrawerTab) => void;
  onClose: () => void;
  lightingMode: 'day' | 'dusk';

  selectedBuilding: CampusBuilding | null;
  indoorBuildingId: string | null;
  activeFloor: number | null;
  selectedRoomId: string | null;
  onEnterIndoor: (buildingId: string, floor?: number | null) => void;
  onExitIndoor: () => void;
  onSelectFloor: (floor: number | null) => void;
  onSelectRoom: (buildingId: string, floor: number, roomId: string) => void;
  onSelectBuilding: (buildingId: string) => void;
  onFocusPoint: (point: [number, number, number]) => void;

  originId: string;
  destinationRoomId: string;
  accessibleRoute: boolean;
  activeRoute: ComputedRoute | null;
  activeStepIndex: number;
  pickLocationMode: boolean;
  gpsStatus: string | null;
  onChangeOrigin: (id: string) => void;
  onChangeDestination: (roomId: string) => void;
  onToggleAccessible: () => void;
  onTogglePickLocation: () => void;
  onUseBrowserGps: () => void;
  onSelectLivePreset: (pos: [number, number, number], headingRad: number) => void;
  onSelectStep: (step: RouteStep, index: number) => void;
  onClearRoute: () => void;
  onNavigateToRoom: (roomId: string) => void;

  dropOffFilter: DropOffCategory | 'all';
  selectedDropOffId: string | null;
  onChangeDropOffFilter: (category: DropOffCategory | 'all') => void;
  onFocusDropOff: (zoneId: string) => void;
  onRouteFromDropOff: (zoneId: string) => void;

  onOpenQr: (target: QrShareTarget) => void;
}

const DROP_OFF_META: Record<
  DropOffCategory,
  {
    label: string;
    short: string;
    badgeCls: string;
  }
> = {
  bus: {
    label: 'Buses',
    short: 'Bus',
    badgeCls: 'bg-[#E31837] text-white',
  },
  car: {
    label: 'Cars',
    short: 'Car',
    badgeCls: 'bg-[#1A73E8] text-white',
  },
  accessibility: {
    label: 'Accessible',
    short: 'Wheel-Trans',
    badgeCls: 'bg-[#0EA5E9] text-white',
  },
  delivery: {
    label: 'Delivery',
    short: 'Delivery',
    badgeCls: 'bg-[#D97706] text-white',
  },
};

function renderDropOffIcon(category: DropOffCategory, className = 'w-3.5 h-3.5') {
  switch (category) {
    case 'bus':
      return <Bus className={className} />;
    case 'car':
      return <CarFront className={className} />;
    case 'accessibility':
      return <Accessibility className={className} />;
    case 'delivery':
      return <Truck className={className} />;
  }
}

const QUICK_DESTINATIONS = [
  { id: 'ACE-102', label: 'ACE 102 Recital Hall' },
  { id: 'ACW-109', label: 'ACW 109 AGYU Gallery' },
  { id: 'ACE-214', label: 'ACE 214 Cinema' },
  { id: 'ACW-204', label: 'ACW 204 Amphitheatre' },
];

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  open,
  tab,
  onChangeTab,
  onClose,
  lightingMode,
  selectedBuilding,
  indoorBuildingId,
  activeFloor,
  selectedRoomId,
  onEnterIndoor,
  onExitIndoor,
  onSelectFloor,
  onSelectRoom,
  onSelectBuilding,
  onFocusPoint,
  originId,
  destinationRoomId,
  accessibleRoute,
  activeRoute,
  activeStepIndex,
  pickLocationMode,
  gpsStatus,
  onChangeOrigin,
  onChangeDestination,
  onToggleAccessible,
  onTogglePickLocation,
  onUseBrowserGps,
  onSelectLivePreset,
  onSelectStep,
  onClearRoute,
  onNavigateToRoom,
  dropOffFilter,
  selectedDropOffId,
  onChangeDropOffFilter,
  onFocusDropOff,
  onRouteFromDropOff,
  onOpenQr,
}) => {
  if (!open) return null;

  const isDusk = lightingMode === 'dusk';
  const allRooms = getAllRooms();
  const activeBuilding = selectedBuilding || CAMPUS_BUILDINGS[0];
  const isInsideThisBuilding = indoorBuildingId === activeBuilding.id;
  const destLookup = findRoomById(destinationRoomId);
  const destBuildingId = destLookup?.building.id || activeBuilding.id;

  const filteredDropOffs =
    dropOffFilter === 'all'
      ? DROP_OFF_ZONES
      : DROP_OFF_ZONES.filter((z) => z.category === dropOffFilter);

  const surfaceCls = isDusk
    ? 'bg-slate-900/95 border-slate-800 text-slate-100'
    : 'bg-white/95 border-slate-200 text-slate-900';

  const cardSurfaceCls = isDusk
    ? 'bg-slate-800/75 border-slate-700/80'
    : 'bg-slate-50 border-slate-200/80';

  const categories: DropOffCategory[] = ['bus', 'car', 'accessibility', 'delivery'];

  return (
    <aside
      aria-label="Accolade Precinct Inspector"
      className={`fixed top-16 right-4 bottom-20 z-20 w-[92vw] sm:w-[376px] rounded-2xl border shadow-xl flex flex-col overflow-hidden transition-colors ${surfaceCls}`}
    >
      {/* Clean Tab Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div
          className={`flex items-center p-0.5 rounded-lg ${
            isDusk ? 'bg-slate-800' : 'bg-slate-100'
          }`}
        >
          {[
            { id: 'building' as DrawerTab, label: 'Explore' },
            { id: 'route' as DrawerTab, label: 'Directions' },
            { id: 'dropoff' as DrawerTab, label: 'Drop-Offs' },
            { id: 'events' as DrawerTab, label: 'Events' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? isDusk
                    ? 'bg-slate-700 text-white shadow-sm'
                    : 'bg-white text-slate-950 shadow-sm'
                  : isDusk
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto campus-scroll p-4 space-y-5">
        {/* TAB 1: ACCOLADE WEST & EAST EXPLORER */}
        {tab === 'building' && (
          <>
            {/* 1-Click Segmented Wing Switcher */}
            <div
              className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${
                isDusk
                  ? 'bg-slate-800/80 border-slate-700'
                  : 'bg-slate-100 border-slate-200'
              }`}
            >
              {CAMPUS_BUILDINGS.map((b) => {
                const active = b.id === activeBuilding.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      if (indoorBuildingId && indoorBuildingId !== b.id) {
                        onEnterIndoor(b.id, activeFloor);
                      } else {
                        onSelectBuilding(b.id);
                      }
                    }}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#E31837] text-white shadow-sm'
                        : isDusk
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    {b.shortName} ({b.code})
                  </button>
                );
              })}
            </div>

            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                <span className="font-mono font-semibold text-[#E31837]">
                  Map {activeBuilding.mapNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span>Hours {activeBuilding.hours}</span>
                <span aria-hidden="true">·</span>
                <span>3 Floors</span>
              </div>
              <h2 className="text-lg font-bold mt-1">{activeBuilding.name}</h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 mt-1">
                {activeBuilding.summary}
              </p>
            </div>

            {/* Primary Indoor Action + Share QR */}
            <div className="flex items-center gap-2">
              {isInsideThisBuilding ? (
                <button
                  type="button"
                  onClick={onExitIndoor}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  <span>Exit Indoor Floors</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onEnterIndoor(activeBuilding.id, null)}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[#E31837] hover:bg-[#C8122E] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Layers className="w-4 h-4" />
                  <span>Inspect 3D Indoor Floors</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onOpenQr({
                    kind: 'building',
                    title: activeBuilding.name,
                    subtitle: `${activeBuilding.discipline} · Map ${activeBuilding.mapNumber}`,
                    code: activeBuilding.code,
                    buildingId: activeBuilding.id,
                  })
                }
                aria-label={`Share QR code for ${activeBuilding.name}`}
                className={`px-3 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  isDusk
                    ? 'border-slate-700 hover:bg-slate-800'
                    : 'border-slate-200 hover:bg-slate-100'
                }`}
              >
                <QrCode className="w-4 h-4" />
                <span>QR</span>
              </button>
            </div>

            {/* Rooms & Venues Directory (First & Fastest to Reach) */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Rooms & Venues
                </h3>
                <div className="flex items-center gap-1">
                  {[null, 1, 2, 3].map((lvl) => (
                    <button
                      key={String(lvl)}
                      type="button"
                      onClick={() => {
                        if (!isInsideThisBuilding) {
                          onEnterIndoor(activeBuilding.id, lvl);
                        } else {
                          onSelectFloor(lvl);
                        }
                      }}
                      className={`px-2 py-1 text-[11px] font-mono rounded cursor-pointer transition-colors ${
                        isInsideThisBuilding && activeFloor === lvl
                          ? 'bg-[#E31837] text-white'
                          : isDusk
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {lvl === null ? 'All' : `L${lvl}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {activeBuilding.floors
                  .filter(
                    (fl) =>
                      !isInsideThisBuilding ||
                      activeFloor === null ||
                      fl.level === activeFloor
                  )
                  .map((fl) => (
                    <div key={fl.level} className="space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {fl.label}
                      </div>
                      <div className="space-y-1.5">
                        {fl.rooms.map((rm: CampusRoom) => {
                          const isSelected = selectedRoomId === rm.id;
                          return (
                            <div
                              key={rm.id}
                              className={`p-2.5 rounded-xl border transition-colors ${
                                isSelected
                                  ? 'border-[#E31837] bg-[#E31837]/5'
                                  : cardSurfaceCls
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectRoom(activeBuilding.id, fl.level, rm.id)
                                  }
                                  className="text-left min-w-0 flex-1 cursor-pointer"
                                >
                                  <div className="text-xs font-semibold truncate">
                                    <span className="font-mono text-[#E31837] mr-1.5">
                                      {rm.code}
                                    </span>
                                    {rm.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 tabular-nums">
                                    <span className="capitalize">{rm.category}</span>
                                    {rm.capacity && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>Cap {rm.capacity}</span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span>Step-free</span>
                                  </div>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onNavigateToRoom(rm.id)}
                                    title="Directions to room"
                                    aria-label={`Directions to ${rm.code}`}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#E31837] text-white hover:bg-[#C8122E] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Navigation className="w-3 h-3" />
                                    <span>Go</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenQr({
                                        kind: 'room',
                                        title: rm.name,
                                        subtitle: `${activeBuilding.name} · Level ${fl.level}`,
                                        code: rm.code,
                                        buildingId: activeBuilding.id,
                                        floor: fl.level,
                                        roomId: rm.id,
                                      })
                                    }
                                    title="Share classroom QR code"
                                    aria-label={`Share QR code for ${rm.code}`}
                                    className={`p-1.5 rounded-lg border cursor-pointer ${
                                      isDusk
                                        ? 'border-slate-700 hover:bg-slate-700'
                                        : 'border-slate-200 hover:bg-slate-200/70'
                                    }`}
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Entrances */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Building Entrances ({activeBuilding.entrances.length})
                </h3>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  Step-free Doors
                </span>
              </div>
              <div className="space-y-1.5">
                {activeBuilding.entrances.map((ent) => (
                  <button
                    key={ent.id}
                    type="button"
                    onClick={() => onFocusPoint(ent.worldPos)}
                    className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${cardSurfaceCls} hover:border-emerald-500`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <DoorOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-xs font-medium truncate">{ent.label}</span>
                    </div>
                    <span className="text-[11px] font-medium text-[#1A73E8] shrink-0">
                      Focus
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Nearest Pick-Up & Drop-Off Bays */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Nearest Drop-Off & Pick-Up Bays
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeTab('dropoff')}
                  className="text-[11px] font-medium text-[#1A73E8] hover:underline cursor-pointer"
                >
                  All 8 Bays
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {categories.map((cat) => {
                  const nearest = findNearestDropOffForBuilding(activeBuilding.id, cat);
                  if (!nearest) return null;
                  const meta = DROP_OFF_META[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => onFocusDropOff(nearest.id)}
                      className={`text-left p-2.5 rounded-xl border cursor-pointer transition-colors ${cardSurfaceCls} hover:border-slate-400`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${meta.badgeCls}`}
                        >
                          {renderDropOffIcon(cat, 'w-3 h-3')}
                        </span>
                        <span className="text-[11px] font-bold truncate">
                          {meta.short}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium truncate mt-1.5">
                        {nearest.shortLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* TAB 2: EASY TURN-BY-TURN DIRECTIONS */}
        {tab === 'route' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold">Accolade Walking Directions</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Automatically routes to the closest ACW or ACE doorway and guides you inside to your room.
              </p>
            </div>

            {/* 1-Tap Origin Shortcuts */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Quick Start From
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeOrigin('origin-live')}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    originId === 'origin-live'
                      ? 'bg-[#1A73E8] text-white border-[#1A73E8]'
                      : cardSurfaceCls
                  }`}
                >
                  <LocateFixed className="w-3 h-3" />
                  <span>My Live Pin</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOrigin('origin-subway-yus')}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    originId === 'origin-subway-yus'
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                      : cardSurfaceCls
                  }`}
                >
                  <TrainFront className="w-3 h-3" />
                  <span>Subway 100</span>
                </button>
                {categories.map((cat) => {
                  const nearest = findNearestDropOffForBuilding(destBuildingId, cat);
                  const meta = DROP_OFF_META[cat];
                  const active = nearest && originId === `dropoff-${nearest.id}`;
                  return (
                    <button
                      key={cat}
                      type="button"
                      disabled={!nearest}
                      onClick={() => {
                        if (nearest) onRouteFromDropOff(nearest.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                        active ? `${meta.badgeCls} border-transparent` : cardSurfaceCls
                      }`}
                    >
                      {renderDropOffIcon(cat, 'w-3 h-3')}
                      <span>{meta.short}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Pin Controls */}
            <div className={`p-3 rounded-xl border space-y-2 ${cardSurfaceCls}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#1A73E8] flex items-center gap-1.5">
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>Move Your Live Pin</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onUseBrowserGps}
                    className={`px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer ${
                      isDusk
                        ? 'border-slate-700 bg-slate-900 hover:bg-slate-700'
                        : 'border-slate-200 bg-white hover:bg-slate-100'
                    }`}
                  >
                    Use GPS
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePickLocation}
                    className={`px-2 py-1 rounded-md border text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                      pickLocationMode
                        ? 'bg-[#1A73E8] text-white border-[#1A73E8]'
                        : isDusk
                        ? 'border-slate-700 bg-slate-900 hover:bg-slate-700'
                        : 'border-slate-200 bg-white hover:bg-slate-100'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>{pickLocationMode ? 'Tap Map' : 'Set on Map'}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 campus-scroll">
                {LIVE_LOCATION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onSelectLivePreset(preset.pos, preset.headingRad);
                      onChangeOrigin('origin-live');
                    }}
                    className={`px-2 py-1 text-[11px] rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isDusk
                        ? 'border-slate-700 text-slate-300 hover:bg-slate-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {gpsStatus && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {gpsStatus}
                </div>
              )}
            </div>

            {/* Origin & Destination Selectors + Quick Venue Shortcuts */}
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Starting Point
                </label>
                <select
                  value={originId}
                  onChange={(e) => onChangeOrigin(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/50 ${
                    isDusk
                      ? 'bg-slate-800 border-slate-700 text-slate-100'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <option value="origin-live">Your Live Location (Map Pin)</option>
                  {CAMPUS_ORIGIN_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  <optgroup label="Bus Drop-Off & Pick-Up">
                    {DROP_OFF_ZONES.filter((z) => z.category === 'bus').map((z) => (
                      <option key={z.id} value={`dropoff-${z.id}`}>
                        {z.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Car Pick-Up / Drop-Off (PPUDO)">
                    {DROP_OFF_ZONES.filter((z) => z.category === 'car').map((z) => (
                      <option key={z.id} value={`dropoff-${z.id}`}>
                        {z.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Accessibility / Wheel-Trans Bays">
                    {DROP_OFF_ZONES.filter((z) => z.category === 'accessibility').map((z) => (
                      <option key={z.id} value={`dropoff-${z.id}`}>
                        {z.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Delivery Loading Docks">
                    {DROP_OFF_ZONES.filter((z) => z.category === 'delivery').map((z) => (
                      <option key={z.id} value={`dropoff-${z.id}`}>
                        {z.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Accolade Wings">
                    {CAMPUS_BUILDINGS.map((b) => (
                      <option key={`b-${b.id}`} value={`b-${b.id}`}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Destination Room or Venue
                </label>
                <select
                  value={destinationRoomId}
                  onChange={(e) => onChangeDestination(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/50 ${
                    isDusk
                      ? 'bg-slate-800 border-slate-700 text-slate-100'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {CAMPUS_BUILDINGS.map((b) => (
                    <optgroup key={b.id} label={`${b.name} (${b.code})`}>
                      {b.floors.flatMap((fl) =>
                        fl.rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.code} · {r.name} (L{r.floor})
                          </option>
                        ))
                      )}
                    </optgroup>
                  ))}
                </select>

                {/* 1-Tap Popular Venues */}
                <div className="flex items-center gap-1.5 overflow-x-auto pt-2 campus-scroll">
                  {QUICK_DESTINATIONS.map((qd) => (
                    <button
                      key={qd.id}
                      type="button"
                      onClick={() => onChangeDestination(qd.id)}
                      className={`px-2 py-1 text-[11px] rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        destinationRoomId === qd.id
                          ? 'bg-[#E31837] text-white border-[#E31837]'
                          : cardSurfaceCls
                      }`}
                    >
                      {qd.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleAccessible}
                className={`w-full px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                  accessibleRoute
                    ? 'bg-[#0EA5E9]/10 border-[#0EA5E9] text-[#0284C7] dark:text-[#38BDF8]'
                    : cardSurfaceCls
                }`}
              >
                <span className="flex items-center gap-2">
                  <Accessibility className="w-4 h-4" />
                  <span>Step-Free Elevator Routing</span>
                </span>
                <span className="font-mono text-[11px]">
                  {accessibleRoute ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            {activeRoute && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className={`p-3.5 rounded-xl border ${cardSurfaceCls}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold flex items-center gap-1.5 tabular-nums">
                        <span className="text-[#0F766E] dark:text-emerald-400">
                          {activeRoute.estimatedMinutes} min
                        </span>
                        <span className="text-slate-400">·</span>
                        <span>{activeRoute.totalDistanceMeters} m</span>
                        <span className="text-slate-400">·</span>
                        <span>Arrive {activeRoute.arrivalTimeLabel}</span>
                      </div>
                      <div className="text-xs font-semibold truncate mt-1">
                        {activeRoute.destinationRoom.code} · {activeRoute.destinationRoom.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        Via {activeRoute.entryEntranceLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onClearRoute}
                      className="text-xs font-medium text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onEnterIndoor(
                          activeRoute.destinationBuilding.id,
                          activeRoute.destinationRoom.floor
                        )
                      }
                      className="flex-1 px-3 py-2 rounded-lg bg-[#E31837] hover:bg-[#C8122E] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Open Level {activeRoute.destinationRoom.floor} Floor</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenQr({
                          kind: 'room',
                          title: activeRoute.destinationRoom.name,
                          subtitle: `${activeRoute.destinationBuilding.name} · Level ${activeRoute.destinationRoom.floor}`,
                          code: activeRoute.destinationRoom.code,
                          buildingId: activeRoute.destinationBuilding.id,
                          floor: activeRoute.destinationRoom.floor,
                          roomId: activeRoute.destinationRoom.id,
                        })
                      }
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                        isDusk ? 'border-slate-700' : 'border-slate-200'
                      }`}
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR</span>
                    </button>
                  </div>
                </div>

                <ol className="space-y-1.5">
                  {activeRoute.steps.map((step, idx) => {
                    const isCurrent = idx === activeStepIndex;
                    return (
                      <li key={step.id}>
                        <button
                          type="button"
                          onClick={() => onSelectStep(step, idx)}
                          className={`w-full text-left p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
                            isCurrent
                              ? 'border-[#1A73E8] bg-[#1A73E8]/10'
                              : `${cardSurfaceCls} hover:border-slate-400`
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              isCurrent
                                ? 'bg-[#1A73E8] text-white'
                                : isDusk
                                ? 'bg-slate-700 text-slate-200'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {renderManoeuvreIcon(step.kind, 'w-4 h-4')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold leading-snug">
                              {step.instruction}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 tabular-nums">
                              <span className="truncate">{step.detail}</span>
                              <span>·</span>
                              <span className="font-mono shrink-0">{step.distanceMeters} m</span>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: DROP-OFF & PICK-UP LOCATIONS AROUND ACCOLADE */}
        {tab === 'dropoff' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold">Accolade Drop-Off & Access Bays</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Eight verified arrival zones around Accolade West and East for buses, passenger cars, Wheel-Trans, and delivery trucks.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeDropOffFilter('all')}
                className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                  dropOffFilter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                    : cardSurfaceCls
                }`}
              >
                All ({DROP_OFF_ZONES.length})
              </button>
              {categories.map((cat) => {
                const meta = DROP_OFF_META[cat];
                const active = dropOffFilter === cat;
                const count = DROP_OFF_ZONES.filter((z) => z.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onChangeDropOffFilter(cat)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active ? `${meta.badgeCls} border-transparent` : cardSurfaceCls
                    }`}
                  >
                    {renderDropOffIcon(cat, 'w-3 h-3')}
                    <span>
                      {meta.label} ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {filteredDropOffs.map((zone: DropOffZone) => {
                const meta = DROP_OFF_META[zone.category];
                const isSelected = selectedDropOffId === zone.id;
                return (
                  <div
                    key={zone.id}
                    className={`p-3.5 rounded-xl border space-y-2 transition-colors ${
                      isSelected
                        ? 'border-[#1A73E8] bg-[#1A73E8]/5'
                        : cardSurfaceCls
                    }`}
                  >
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {zone.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{zone.roadName}</span>
                      </div>
                      <div className="text-xs font-bold mt-0.5 leading-snug">
                        {zone.name}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {zone.detail}
                    </p>

                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {zone.rules}
                    </div>

                    <div className="pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onFocusDropOff(zone.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          isDusk
                            ? 'border-slate-700 hover:bg-slate-700'
                            : 'border-slate-200 bg-white hover:bg-slate-100'
                        }`}
                      >
                        Focus Bay
                      </button>
                      <button
                        type="button"
                        onClick={() => onRouteFromDropOff(zone.id)}
                        className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${meta.badgeCls}`}
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Walk Inside</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: ACCOLADE EVENTS & SHAREABLE QR CODES */}
        {tab === 'events' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold">Accolade Events & QR Sharing</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Route straight into a performance hall or gallery, or generate a scannable QR poster for guests.
              </p>
            </div>

            <div className="space-y-2.5">
              {CAMPUS_EVENTS.map((ev) => (
                <div
                  key={ev.id}
                  className={`p-3.5 rounded-xl border space-y-2 ${cardSurfaceCls}`}
                >
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-3 h-3 text-[#E31837] shrink-0" />
                    <span>{ev.dateLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ev.timeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {ev.roomId}
                    </span>
                  </div>

                  <div className="text-xs font-bold leading-snug">{ev.title}</div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ev.description}
                  </p>

                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateToRoom(ev.roomId);
                        onEnterIndoor(ev.buildingId, ev.floor);
                      }}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#E31837] hover:bg-[#C8122E] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Route Here</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onOpenQr({
                          kind: 'event',
                          title: ev.title,
                          subtitle: `${ev.dateLabel} · ${ev.timeLabel} · ${ev.roomId}`,
                          code: ev.roomId,
                          buildingId: ev.buildingId,
                          floor: ev.floor,
                          roomId: ev.roomId,
                          eventId: ev.id,
                        })
                      }
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        isDusk
                          ? 'border-slate-700 hover:bg-slate-700'
                          : 'border-slate-200 hover:bg-slate-200/60'
                      }`}
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Share QR</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
