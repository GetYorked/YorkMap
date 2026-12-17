import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomDock } from './components/BottomDock';
import { DrawerTab, InspectorDrawer } from './components/InspectorDrawer';
import { NavigationBanner } from './components/NavigationBanner';
import { QrShareModal, QrShareTarget } from './components/QrShareModal';
import { NavSection, TopNav } from './components/TopNav';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_EVENTS,
  DropOffCategory,
  findBuildingById,
  findDropOffById,
  findRoomById,
  latLngToWorld,
  LIVE_LOCATION_PRESETS,
} from './data/campusData';
import {
  CampusSceneManager,
  ScreenLabelItem,
} from './three/CampusSceneManager';
import {
  computeCampusRoute,
  RouteStep,
} from './utils/pathfinding';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CampusSceneManager | null>(null);
  const labelNodesRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const lastLabelSignatureRef = useRef<string>('');

  const [lightingMode, setLightingMode] = useState<'day' | 'dusk'>('day');
  const [navSection, setNavSection] = useState<NavSection>('map');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('building');

  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [indoorBuildingId, setIndoorBuildingId] = useState<string | null>(null);
  const [activeFloor, setActiveFloor] = useState<number | null>(null);
  const [explodeFloors, setExplodeFloors] = useState(true);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  // 2D general map by default; clicking a building extrudes it to 3D
  const [allBuildings3D, setAllBuildings3D] = useState<boolean>(false);

  // Drop-off & Pick-up state (Buses, Cars, Accessibility, Delivery)
  const [dropOffFilter, setDropOffFilter] = useState<DropOffCategory | 'all'>('all');
  const [selectedDropOffId, setSelectedDropOffId] = useState<string | null>(null);

  // Live User Location (shown on map BEFORE inputting directions)
  const [liveUserPos, setLiveUserPos] = useState<[number, number, number]>(
    LIVE_LOCATION_PRESETS[0].pos
  );
  const [liveHeadingRad, setLiveHeadingRad] = useState<number>(
    LIVE_LOCATION_PRESETS[0].headingRad
  );
  const [pickLocationMode, setPickLocationMode] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  // Google Maps-inspired route state (defaults to Live Location origin -> Recital Hall)
  const [originId, setOriginId] = useState<string>('origin-live');
  const [destinationRoomId, setDestinationRoomId] = useState<string>('ACE-102');
  const [accessibleRoute, setAccessibleRoute] = useState<boolean>(false);
  const [routeEnabled, setRouteEnabled] = useState<boolean>(false);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);

  const [qrTarget, setQrTarget] = useState<QrShareTarget | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [labelItems, setLabelItems] = useState<ScreenLabelItem[]>([]);
  const [activeEventBanner, setActiveEventBanner] = useState<string | null>(null);

  const activeRoute = useMemo(() => {
    if (!routeEnabled) return null;
    return computeCampusRoute(
      originId,
      destinationRoomId,
      accessibleRoute,
      liveUserPos
    );
  }, [
    routeEnabled,
    originId,
    destinationRoomId,
    accessibleRoute,
    liveUserPos,
  ]);

  const selectedBuilding = useMemo(
    () => (selectedBuildingId ? findBuildingById(selectedBuildingId) ?? null : null),
    [selectedBuildingId]
  );

  // Reset active guidance step when route topology changes
  useEffect(() => {
    setActiveStepIndex(0);
  }, [originId, destinationRoomId, accessibleRoute, routeEnabled]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', lightingMode === 'dusk');
    sceneRef.current?.setLightingMode(lightingMode);
  }, [lightingMode]);

  // Sync scene state cleanly without recreating WebGL context
  useEffect(() => {
    sceneRef.current?.setSelectedBuilding(selectedBuildingId);
  }, [selectedBuildingId]);

  useEffect(() => {
    sceneRef.current?.setSelectedDropOff(selectedDropOffId);
  }, [selectedDropOffId]);

  useEffect(() => {
    sceneRef.current?.setDropOffFilter(dropOffFilter);
  }, [dropOffFilter]);

  useEffect(() => {
    sceneRef.current?.setIndoorView(indoorBuildingId, activeFloor, explodeFloors);
  }, [indoorBuildingId, activeFloor, explodeFloors]);

  useEffect(() => {
    sceneRef.current?.setSelectedRoom(selectedRoomId);
  }, [selectedRoomId]);

  useEffect(() => {
    sceneRef.current?.setActiveRoute(activeRoute);
  }, [activeRoute]);

  useEffect(() => {
    sceneRef.current?.setAllBuildings3D(allBuildings3D);
  }, [allBuildings3D]);

  useEffect(() => {
    sceneRef.current?.setPickLocationMode(pickLocationMode);
  }, [pickLocationMode]);

  useEffect(() => {
    sceneRef.current?.setLiveUserLocation(liveUserPos, liveHeadingRad);
  }, [liveUserPos, liveHeadingRad]);

  // Handlers
  const handleSelectBuilding = useCallback((buildingId: string | null) => {
    if (!buildingId) {
      setSelectedBuildingId(null);
      return;
    }
    setSelectedBuildingId(buildingId);
    setSelectedDropOffId(null);
    setDrawerTab('building');
    setDrawerOpen(true);
    setNavSection('map');
  }, []);

  const handleEnterIndoor = useCallback(
    (buildingId: string, floor: number | null = null) => {
      setSelectedBuildingId(buildingId);
      setIndoorBuildingId(buildingId);
      setActiveFloor(floor);
      setSelectedDropOffId(null);
      setDrawerTab('building');
      setDrawerOpen(true);
      setNavSection('indoor');
    },
    []
  );

  const handleExitIndoor = useCallback(() => {
    setIndoorBuildingId(null);
    setActiveFloor(null);
    setSelectedRoomId(null);
    setNavSection('map');
    if (selectedBuildingId) {
      sceneRef.current?.setSelectedBuilding(selectedBuildingId);
    } else {
      sceneRef.current?.resetOverview();
    }
  }, [selectedBuildingId]);

  const handleSelectRoom = useCallback(
    (buildingId: string, floor: number, roomId: string) => {
      setSelectedBuildingId(buildingId);
      setIndoorBuildingId(buildingId);
      setActiveFloor(floor);
      setSelectedRoomId(roomId);
      setDrawerTab('building');
      setDrawerOpen(true);
      setNavSection('indoor');

      const lookup = findRoomById(roomId);
      if (lookup) {
        sceneRef.current?.focusRoom(buildingId, floor, lookup.room);
      }
    },
    []
  );

  const handleNavigateToRoom = useCallback((roomId: string) => {
    setDestinationRoomId(roomId);
    setRouteEnabled(true);
    setDrawerTab('route');
    setDrawerOpen(true);
    const lookup = findRoomById(roomId);
    if (lookup) {
      setSelectedBuildingId(lookup.building.id);
      setSelectedRoomId(roomId);
    }
  }, []);

  const handleSelectStep = useCallback(
    (step: RouteStep, index: number) => {
      setActiveStepIndex(index);
      if (step.buildingId && step.floor) {
        setSelectedBuildingId(step.buildingId);
        setIndoorBuildingId(step.buildingId);
        setActiveFloor(step.floor);
        setNavSection('indoor');
      } else {
        setIndoorBuildingId(null);
        setActiveFloor(null);
        setNavSection('map');
      }
      sceneRef.current?.focusPointOnMap(step.focusPoint);
    },
    []
  );

  const handleUseBrowserGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('Browser GPS unavailable — click Set on Map or pick a campus spot.');
      return;
    }
    setGpsStatus('Locating your Keele Campus position…');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, heading } = position.coords;
        const mapped = latLngToWorld(latitude, longitude);

        if (mapped.inBounds) {
          const clampedX = Math.max(-18, Math.min(38, mapped.x));
          const clampedZ = Math.max(-18, Math.min(32, mapped.z));
          setLiveUserPos([clampedX, 0.15, clampedZ]);
          if (typeof heading === 'number' && !Number.isNaN(heading)) {
            setLiveHeadingRad((heading * Math.PI) / 180);
          }
          setOriginId('origin-live');
          setGpsStatus('Live GPS position synced to Accolade Precinct.');
          sceneRef.current?.focusPointOnMap([clampedX, 0.5, clampedZ]);
        } else {
          setGpsStatus(
            'GPS is outside Accolade Precinct — choose a preset spot or tap Set My Spot.'
          );
        }
      },
      () => {
        setGpsStatus('Location permission declined — click Set on Map to move your pin.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }, []);

  const handleFocusDropOff = useCallback((zoneId: string) => {
    setIndoorBuildingId(null);
    setSelectedDropOffId(zoneId);
    setDrawerTab('dropoff');
    setDrawerOpen(true);
    setNavSection('dropoff');
    sceneRef.current?.focusDropOff(zoneId);
  }, []);

  const handleRouteFromDropOff = useCallback((zoneId: string) => {
    const zone = findDropOffById(zoneId);
    setIndoorBuildingId(null);
    setSelectedDropOffId(zoneId);
    setOriginId(`dropoff-${zoneId}`);
    if (zone?.category === 'accessibility') {
      setAccessibleRoute(true);
    }
    setRouteEnabled(true);
    setDrawerTab('route');
    setDrawerOpen(true);
    if (zone) {
      sceneRef.current?.focusPointOnMap(zone.position);
    }
  }, []);

  const handleTopNavSection = useCallback(
    (section: NavSection) => {
      setNavSection(section);
      if (section === 'map') {
        setIndoorBuildingId(null);
        setSelectedDropOffId(null);
        sceneRef.current?.resetOverview();
      } else if (section === 'indoor') {
        const targetId = selectedBuildingId || 'accolade-east';
        handleEnterIndoor(targetId, null);
      } else if (section === 'dropoff') {
        setIndoorBuildingId(null);
        setDrawerTab('dropoff');
        setDrawerOpen(true);
      } else if (section === 'events') {
        setDrawerTab('events');
        setDrawerOpen(true);
      }
    },
    [selectedBuildingId, handleEnterIndoor]
  );

  const applyDeepLinkParams = useCallback(
    (params: {
      buildingId?: string | null;
      floor?: number | null;
      roomId?: string | null;
      eventId?: string | null;
    }) => {
      const { buildingId, floor, roomId, eventId } = params;
      if (eventId) {
        const ev = CAMPUS_EVENTS.find((e) => e.id === eventId);
        if (ev) {
          setActiveEventBanner(`${ev.title} · ${ev.dateLabel} ${ev.timeLabel}`);
          setDestinationRoomId(ev.roomId);
          setRouteEnabled(true);
          handleSelectRoom(ev.buildingId, ev.floor, ev.roomId);
          return;
        }
      }
      if (roomId) {
        const found = findRoomById(roomId);
        if (found) {
          setDestinationRoomId(found.room.id);
          setRouteEnabled(true);
          handleSelectRoom(found.building.id, found.floor, found.room.id);
          return;
        }
      }
      if (buildingId && findBuildingById(buildingId)) {
        if (floor) {
          handleEnterIndoor(buildingId, floor);
        } else {
          handleSelectBuilding(buildingId);
        }
      }
    },
    [handleEnterIndoor, handleSelectBuilding, handleSelectRoom]
  );

  // Mount Three.js CampusSceneManager once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const manager = new CampusSceneManager(mount, {
      onSelectBuilding: (id) => handleSelectBuilding(id),
      onSelectRoom: (bId, fl, rId) => handleSelectRoom(bId, fl, rId),
      onSelectDropOff: (zoneId) => handleFocusDropOff(zoneId),
      onMoveUserLocation: (pos) => {
        setLiveUserPos(pos);
        setOriginId('origin-live');
        setPickLocationMode(false);
        setGpsStatus('Live pin moved to selected campus spot.');
      },
      onContextStatusChange: (lost) => setContextLost(lost),
      onLabelsUpdate: (labels) => {
        const sig = labels
          .map((l) => `${l.id}:${l.selected ? 1 : 0}`)
          .join('|');
        if (sig !== lastLabelSignatureRef.current) {
          lastLabelSignatureRef.current = sig;
          setLabelItems(labels);
        }
        for (const l of labels) {
          const el = labelNodesRef.current.get(l.id);
          if (el) {
            el.style.transform = `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        }
      },
    });

    sceneRef.current = manager;

    // Handle initial QR deep-link URL query parameters
    const sp = new URLSearchParams(window.location.search);
    const bParam = sp.get('building');
    const flParam = sp.get('floor') ? Number(sp.get('floor')) : null;
    const rmParam = sp.get('room');
    const evParam = sp.get('event');
    if (bParam || rmParam || evParam) {
      setTimeout(() => {
        applyDeepLinkParams({
          buildingId: bParam,
          floor: flParam,
          roomId: rmParam,
          eventId: evParam,
        });
      }, 150);
    }

    return () => {
      manager.dispose();
      sceneRef.current = null;
    };
  }, [
    applyDeepLinkParams,
    handleFocusDropOff,
    handleSelectBuilding,
    handleSelectRoom,
  ]);

  // Escape key closes QR modal, pick mode, or drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (qrTarget) {
          setQrTarget(null);
        } else if (pickLocationMode) {
          setPickLocationMode(false);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [qrTarget, pickLocationMode, drawerOpen]);

  const isDusk = lightingMode === 'dusk';

  const findEntranceById = (entId: string) => {
    for (const b of CAMPUS_BUILDINGS) {
      const found = b.entrances.find((e) => e.id === entId);
      if (found) return found;
    }
    return null;
  };

  const getDropOffLabelStyle = (category?: DropOffCategory, selected?: boolean) => {
    if (selected) {
      return 'px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-950 text-white border-white shadow-md';
    }
    switch (category) {
      case 'bus':
        return 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#E31837] text-white border-white/60';
      case 'car':
        return 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#1A73E8] text-white border-white/60';
      case 'accessibility':
        return 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#0EA5E9] text-white border-white/60';
      case 'delivery':
        return 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#D97706] text-white border-white/60';
      default:
        return 'px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-slate-800 text-white border-white/50';
    }
  };

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden select-none ${
        isDusk ? 'bg-[#0E1624] text-slate-100' : 'bg-[#EDF1F5] text-slate-900'
      }`}
    >
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/90 text-white p-6">
          <div className="max-w-sm text-center space-y-2">
            <h2 className="text-lg font-bold">3D Graphics Context Paused</h2>
            <p className="text-xs text-slate-300">
              Your browser temporarily paused WebGL rendering. Restoring campus view…
            </p>
          </div>
        </div>
      )}

      {/* Semantic 3D Projected Labels Layer (Direct 60fps Transforms) */}
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
        {labelItems.map((item) => {
          const isBuilding = item.kind === 'building';
          const isDropOff = item.kind === 'dropoff';
          const isRoom = item.kind === 'room';
          const isUser = item.kind === 'user';
          const isEntrance = item.kind === 'entrance';
          const isLandmark = item.kind === 'landmark';

          return (
            <button
              key={item.id}
              ref={(el) => {
                if (el) {
                  labelNodesRef.current.set(item.id, el);
                  el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
                } else {
                  labelNodesRef.current.delete(item.id);
                }
              }}
              type="button"
              onClick={() => {
                if (isBuilding) {
                  handleSelectBuilding(item.id.replace('b-', ''));
                } else if (isDropOff) {
                  handleFocusDropOff(item.id.replace(/^d-/, ''));
                } else if (isLandmark) {
                  setOriginId('origin-subway-yus');
                  setRouteEnabled(true);
                  setDrawerTab('route');
                  setDrawerOpen(true);
                } else if (isUser) {
                  setDrawerTab('route');
                  setDrawerOpen(true);
                  sceneRef.current?.focusPointOnMap(liveUserPos);
                } else if (isEntrance) {
                  const ent = findEntranceById(item.id.replace('e-', ''));
                  if (ent) sceneRef.current?.focusPointOnMap(ent.worldPos);
                } else if (isRoom) {
                  const rmId = item.id.replace('r-', '');
                  const found = findRoomById(rmId);
                  if (found) {
                    handleSelectRoom(found.building.id, found.floor, found.room.id);
                  }
                }
              }}
              className={`pointer-events-auto absolute top-0 left-0 cursor-pointer transition-colors duration-150 shadow-sm border ${
                isUser
                  ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#1A73E8] text-white border-white/80 shadow-md'
                  : isEntrance
                  ? 'px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-600 text-white border-white/60'
                  : isDropOff
                  ? getDropOffLabelStyle(item.category, item.selected)
                  : isLandmark
                  ? 'px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#1E293B] text-amber-300 border-amber-400/50'
                  : isRoom
                  ? item.selected
                    ? 'px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#E31837] text-white border-[#E31837]'
                    : isDusk
                    ? 'px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-900/95 text-slate-100 border-slate-700 hover:border-[#E31837]'
                    : 'px-2 py-0.5 rounded-md text-[11px] font-medium bg-white/95 text-slate-900 border-slate-300 hover:border-[#E31837]'
                  : item.selected
                  ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#E31837] text-white border-[#E31837]'
                  : isDusk
                  ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-900/92 text-slate-100 border-slate-700 hover:border-slate-500'
                  : 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/92 text-slate-900 border-slate-200 hover:border-slate-400'
              }`}
            >
              {isBuilding && (
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className={`font-mono text-[10px] ${
                      item.selected ? 'text-white/90' : 'text-[#E31837]'
                    }`}
                  >
                    {item.code}
                  </span>
                  <span>{item.title}</span>
                </span>
              )}
              {isUser && (
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-white" />
                  <span>You · Live</span>
                </span>
              )}
              {isEntrance && <span className="whitespace-nowrap">Entry</span>}
              {isDropOff && (
                <span className="whitespace-nowrap">
                  {item.code} · {item.title}
                </span>
              )}
              {isLandmark && (
                <span className="whitespace-nowrap">
                  {item.code} · {item.title}
                </span>
              )}
              {isRoom && (
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <span className="font-mono text-[10px] opacity-80">{item.code}</span>
                  <span>·</span>
                  <span className="max-w-[130px] truncate">{item.title}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Top Navigation Bar */}
      <TopNav
        activeSection={navSection}
        onSelectSection={handleTopNavSection}
        onPlanRoute={() => {
          setRouteEnabled(true);
          setDrawerTab('route');
          setDrawerOpen(true);
        }}
        lightingMode={lightingMode}
      />

      {/* Top-Left Guidance Stack: Google Maps Turn-by-Turn Banner + Event Notice */}
      {(activeRoute || activeEventBanner) && (
        <div className="fixed top-16 left-4 z-20 flex flex-col gap-2 pointer-events-none">
          {activeRoute && (
            <NavigationBanner
              route={activeRoute}
              activeStepIndex={activeStepIndex}
              onSelectStep={handleSelectStep}
              onCloseRoute={() => setRouteEnabled(false)}
              lightingMode={lightingMode}
            />
          )}

          {activeEventBanner && (
            <div
              className={`pointer-events-auto px-4 py-2.5 rounded-xl border shadow-md flex items-center gap-3 text-xs ${
                isDusk
                  ? 'bg-slate-900/95 border-slate-700 text-slate-100'
                  : 'bg-white/95 border-slate-200 text-slate-900'
              }`}
            >
              <span className="font-semibold text-[#E31837]">Event Route Active</span>
              <span className="text-slate-600 dark:text-slate-300 truncate max-w-xs">
                {activeEventBanner}
              </span>
              <button
                type="button"
                onClick={() => setActiveEventBanner(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer ml-1"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {/* Contextual Right-Edge Inspector Drawer */}
      <InspectorDrawer
        open={drawerOpen}
        tab={drawerTab}
        onChangeTab={(t) => {
          setDrawerTab(t);
          if (t === 'dropoff') setNavSection('dropoff');
          else if (t === 'events') setNavSection('events');
        }}
        onClose={() => setDrawerOpen(false)}
        lightingMode={lightingMode}
        selectedBuilding={selectedBuilding}
        indoorBuildingId={indoorBuildingId}
        activeFloor={activeFloor}
        selectedRoomId={selectedRoomId}
        onEnterIndoor={handleEnterIndoor}
        onExitIndoor={handleExitIndoor}
        onSelectFloor={(fl) => setActiveFloor(fl)}
        onSelectRoom={handleSelectRoom}
        onSelectBuilding={handleSelectBuilding}
        onFocusPoint={(pt) => sceneRef.current?.focusPointOnMap(pt)}
        originId={originId}
        destinationRoomId={destinationRoomId}
        accessibleRoute={accessibleRoute}
        activeRoute={activeRoute}
        activeStepIndex={activeStepIndex}
        pickLocationMode={pickLocationMode}
        gpsStatus={gpsStatus}
        onChangeOrigin={(id) => {
          setOriginId(id);
          setRouteEnabled(true);
        }}
        onChangeDestination={(rmId) => {
          setDestinationRoomId(rmId);
          setRouteEnabled(true);
        }}
        onToggleAccessible={() => setAccessibleRoute((v) => !v)}
        onTogglePickLocation={() => setPickLocationMode((v) => !v)}
        onUseBrowserGps={handleUseBrowserGps}
        onSelectLivePreset={(pos, heading) => {
          setLiveUserPos(pos);
          setLiveHeadingRad(heading);
          setGpsStatus(null);
          sceneRef.current?.focusPointOnMap(pos);
        }}
        onSelectStep={handleSelectStep}
        onClearRoute={() => setRouteEnabled(false)}
        onNavigateToRoom={handleNavigateToRoom}
        dropOffFilter={dropOffFilter}
        selectedDropOffId={selectedDropOffId}
        onChangeDropOffFilter={(cat) => setDropOffFilter(cat)}
        onFocusDropOff={handleFocusDropOff}
        onRouteFromDropOff={handleRouteFromDropOff}
        onOpenQr={(target) => setQrTarget(target)}
      />

      {/* Collapsible Bottom Control Dock */}
      <BottomDock
        lightingMode={lightingMode}
        onToggleLighting={() =>
          setLightingMode((m) => (m === 'day' ? 'dusk' : 'day'))
        }
        accessibleRoute={accessibleRoute}
        onToggleAccessible={() => setAccessibleRoute((v) => !v)}
        allBuildings3D={allBuildings3D}
        onToggleAllBuildings3D={() => setAllBuildings3D((v) => !v)}
        pickLocationMode={pickLocationMode}
        onTogglePickLocation={() => setPickLocationMode((v) => !v)}
        selectedBuildingId={selectedBuildingId}
        indoorBuildingId={indoorBuildingId}
        activeFloor={activeFloor}
        explodeFloors={explodeFloors}
        onSelectFloor={(fl) => setActiveFloor(fl)}
        onToggleExplode={() => setExplodeFloors((e) => !e)}
        onExitIndoor={handleExitIndoor}
        onResetCamera={() => {
          setSelectedDropOffId(null);
          setSelectedBuildingId(null);
          setIndoorBuildingId(null);
          sceneRef.current?.resetOverview();
        }}
        onJumpToBuilding={(bId) => {
          if (indoorBuildingId) {
            handleEnterIndoor(bId, activeFloor);
          } else {
            handleSelectBuilding(bId);
          }
        }}
        onJumpToRoom={(bId, fl, rmId) => handleSelectRoom(bId, fl, rmId)}
        onJumpToEvent={(evId) => {
          const ev = CAMPUS_EVENTS.find((e) => e.id === evId);
          if (ev) {
            setDestinationRoomId(ev.roomId);
            setRouteEnabled(true);
            handleSelectRoom(ev.buildingId, ev.floor, ev.roomId);
          }
        }}
        onJumpToDropOff={(zoneId) => handleFocusDropOff(zoneId)}
        onOpenDropOffs={() => handleTopNavSection('dropoff')}
        onOpenEvents={() => handleTopNavSection('events')}
      />

      {/* Shareable QR Code Modal */}
      <QrShareModal
        target={qrTarget}
        onClose={() => setQrTarget(null)}
        onSimulateScan={(target) => {
          setQrTarget(null);
          applyDeepLinkParams({
            buildingId: target.buildingId,
            floor: target.floor ?? null,
            roomId: target.roomId ?? null,
            eventId: target.eventId ?? null,
          });
        }}
        lightingMode={lightingMode}
      />
    </div>
  );
}
