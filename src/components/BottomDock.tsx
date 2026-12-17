import React, { useMemo, useState } from 'react';
import {
  Accessibility,
  Box,
  Calendar,
  CarFront,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Layers,
  Map as MapIcon,
  Moon,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_EVENTS,
  DROP_OFF_ZONES,
  getAllRooms,
} from '../data/campusData';

interface BottomDockProps {
  lightingMode: 'day' | 'dusk';
  onToggleLighting: () => void;
  accessibleRoute: boolean;
  onToggleAccessible: () => void;
  allBuildings3D: boolean;
  onToggleAllBuildings3D: () => void;
  pickLocationMode: boolean;
  onTogglePickLocation: () => void;
  selectedBuildingId: string | null;
  indoorBuildingId: string | null;
  activeFloor: number | null;
  explodeFloors: boolean;
  onSelectFloor: (floor: number | null) => void;
  onToggleExplode: () => void;
  onExitIndoor: () => void;
  onResetCamera: () => void;
  onJumpToBuilding: (buildingId: string) => void;
  onJumpToRoom: (buildingId: string, floor: number, roomId: string) => void;
  onJumpToEvent: (eventId: string) => void;
  onJumpToDropOff: (zoneId: string) => void;
  onOpenDropOffs: () => void;
  onOpenEvents: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  lightingMode,
  onToggleLighting,
  accessibleRoute,
  onToggleAccessible,
  allBuildings3D,
  onToggleAllBuildings3D,
  pickLocationMode,
  onTogglePickLocation,
  selectedBuildingId,
  indoorBuildingId,
  activeFloor,
  explodeFloors,
  onSelectFloor,
  onToggleExplode,
  onExitIndoor,
  onResetCamera,
  onJumpToBuilding,
  onJumpToRoom,
  onJumpToEvent,
  onJumpToDropOff,
  onOpenDropOffs,
  onOpenEvents,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const isDusk = lightingMode === 'dusk';
  const allRooms = useMemo(() => getAllRooms(), []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const roomMatches = allRooms
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((r) => ({
        kind: 'room' as const,
        id: r.id,
        title: `${r.code} · ${r.name}`,
        meta: `Level ${r.floor} · ${r.category}`,
        buildingId: r.buildingId,
        floor: r.floor,
        roomId: r.id,
      }));

    const dropOffMatches = DROP_OFF_ZONES.filter(
      (z) =>
        z.name.toLowerCase().includes(q) ||
        z.shortLabel.toLowerCase().includes(q) ||
        z.category.toLowerCase().includes(q) ||
        z.roadName.toLowerCase().includes(q)
    )
      .slice(0, 4)
      .map((z) => ({
        kind: 'dropoff' as const,
        id: z.id,
        title: z.name,
        meta: `${z.code} · ${z.roadName}`,
      }));

    const buildingMatches = CAMPUS_BUILDINGS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.discipline.toLowerCase().includes(q)
    ).map((b) => ({
      kind: 'building' as const,
      id: b.id,
      title: `${b.name} (#${b.mapNumber})`,
      meta: `${b.code} · ${b.discipline}`,
      buildingId: b.id,
    }));

    const eventMatches = CAMPUS_EVENTS.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        ev.organizer.toLowerCase().includes(q)
    )
      .slice(0, 3)
      .map((ev) => ({
        kind: 'event' as const,
        id: ev.id,
        title: ev.title,
        meta: `${ev.dateLabel} · ${ev.timeLabel} · ${ev.roomId}`,
      }));

    return [...roomMatches, ...dropOffMatches, ...buildingMatches, ...eventMatches].slice(
      0,
      8
    );
  }, [query, allRooms]);

  const surfaceCls = isDusk
    ? 'bg-slate-900/95 border-slate-700/90 text-slate-100'
    : 'bg-white/95 border-slate-200 text-slate-900';

  const subtleBtnCls = isDusk
    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200';

  const activeWingId = indoorBuildingId || selectedBuildingId;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none"
      style={{ maxWidth: 'min(980px, 96vw)', width: 'max-content' }}
    >
      {/* Pick Location Hint Banner */}
      {pickLocationMode && (
        <div className="pointer-events-auto mb-1.5 px-3.5 py-1.5 rounded-lg bg-[#1A73E8] text-white text-xs font-medium shadow-md flex items-center gap-2">
          <Crosshair className="w-3.5 h-3.5 shrink-0" />
          <span>Click anywhere near Accolade West or East to move your live pin</span>
          <button
            type="button"
            onClick={onTogglePickLocation}
            className="ml-1 underline text-white/90 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Collapse / Expand tab */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-label={collapsed ? 'Show controls' : 'Hide controls'}
        className={`pointer-events-auto mb-1.5 px-3 py-1 rounded-t-lg border border-b-0 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${surfaceCls}`}
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span className="whitespace-nowrap">{collapsed ? 'Show Controls' : 'Hide Controls'}</span>
      </button>

      {!collapsed && (
        <div
          className={`pointer-events-auto relative rounded-xl border shadow-lg px-3 py-2.5 flex flex-wrap items-center justify-center gap-2 transition-transform duration-200 ${surfaceCls}`}
        >
          {/* Search Results Popover */}
          {searchFocused && query.trim().length > 0 && (
            <div
              className={`absolute bottom-full left-0 mb-2 w-80 max-w-[90vw] rounded-xl border shadow-xl overflow-hidden ${surfaceCls}`}
            >
              {searchResults.length === 0 ? (
                <div className="px-4 py-3 text-xs text-slate-500">
                  No Accolade rooms, bays, or events match &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <ul className="divide-y divide-slate-200/60 dark:divide-slate-800 max-h-72 overflow-y-auto campus-scroll">
                  {searchResults.map((res) => (
                    <li key={`${res.kind}-${res.id}`}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          if (res.kind === 'building') {
                            onJumpToBuilding(res.buildingId);
                          } else if (res.kind === 'room') {
                            onJumpToRoom(res.buildingId, res.floor, res.roomId);
                          } else if (res.kind === 'dropoff') {
                            onJumpToDropOff(res.id);
                          } else {
                            onJumpToEvent(res.id);
                          }
                          setQuery('');
                          setSearchFocused(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 cursor-pointer transition-colors ${
                          isDusk ? 'hover:bg-slate-800' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{res.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {res.meta}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Instant 1-Click ACW / ACE Wing Switcher */}
          <div
            className={`flex items-center p-0.5 rounded-lg border ${
              isDusk ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
            }`}
          >
            {CAMPUS_BUILDINGS.map((b) => {
              const active = activeWingId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onJumpToBuilding(b.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#E31837] text-white'
                      : isDusk
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {b.code} {b.id === 'accolade-west' ? 'West' : 'East'}
                </button>
              );
            })}
          </div>

          {/* Quick Jump Search */}
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 120)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ACW / ACE rooms, bays…"
              className={`pl-8 pr-7 py-1.5 w-48 sm:w-56 text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#E31837]/50 ${
                isDusk
                  ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
              }`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Indoor Cutaway Floor Controls (when inside ACW or ACE) */}
          {indoorBuildingId && (
            <div className="flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-700">
              <div
                className={`flex items-center p-0.5 rounded-lg border ${
                  isDusk ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
                }`}
              >
                {[
                  { label: 'All', val: null },
                  { label: 'L1', val: 1 },
                  { label: 'L2', val: 2 },
                  { label: 'L3', val: 3 },
                ].map((tab) => {
                  const active = activeFloor === tab.val;
                  return (
                    <button
                      key={tab.label}
                      type="button"
                      onClick={() => onSelectFloor(tab.val)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#E31837] text-white'
                          : isDusk
                          ? 'text-slate-300 hover:text-white'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {activeFloor === null && (
                <button
                  type="button"
                  onClick={onToggleExplode}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    explodeFloors
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                      : subtleBtnCls
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Explode</span>
                </button>
              )}

              <button
                type="button"
                onClick={onExitIndoor}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap shrink-0 ${subtleBtnCls}`}
              >
                Exit
              </button>
            </div>
          )}

          {/* 2D Plan / 3D Both Wings Toggle */}
          <button
            type="button"
            onClick={onToggleAllBuildings3D}
            aria-pressed={allBuildings3D}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              allBuildings3D
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                : subtleBtnCls
            }`}
          >
            {allBuildings3D ? <Box className="w-3.5 h-3.5" /> : <MapIcon className="w-3.5 h-3.5" />}
            <span>{allBuildings3D ? '3D View' : '2D Plan'}</span>
          </button>

          {/* Set My Live Spot on Map */}
          <button
            type="button"
            onClick={onTogglePickLocation}
            aria-pressed={pickLocationMode}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              pickLocationMode
                ? 'bg-[#1A73E8] text-white border-[#1A73E8]'
                : subtleBtnCls
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{pickLocationMode ? 'Tap Map…' : 'Set My Spot'}</span>
          </button>

          {/* Accessible Routing Toggle */}
          <button
            type="button"
            onClick={onToggleAccessible}
            aria-pressed={accessibleRoute}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              accessibleRoute
                ? 'bg-[#0EA5E9] text-white border-[#0EA5E9]'
                : subtleBtnCls
            }`}
          >
            <Accessibility className="w-3.5 h-3.5" />
            <span>Step-Free</span>
          </button>

          {/* Day / Dusk Atmosphere Toggle */}
          <button
            type="button"
            onClick={onToggleLighting}
            aria-label={isDusk ? 'Switch to daylight' : 'Switch to dusk'}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${subtleBtnCls}`}
          >
            {isDusk ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          {/* Camera Reset */}
          <button
            type="button"
            onClick={onResetCamera}
            aria-label="Reset precinct view"
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${subtleBtnCls}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Mobile quick access for Drop-offs & Events */}
          <button
            type="button"
            onClick={onOpenDropOffs}
            className={`md:hidden px-3 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${subtleBtnCls}`}
          >
            <CarFront className="w-3.5 h-3.5" />
            <span>Drop-offs</span>
          </button>
          <button
            type="button"
            onClick={onOpenEvents}
            className={`md:hidden px-3 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${subtleBtnCls}`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Events</span>
          </button>
        </div>
      )}
    </div>
  );
};
