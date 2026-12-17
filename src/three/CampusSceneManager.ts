import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_LANDMARKS,
  CAMPUS_ROADS,
  CampusRoom,
  DROP_OFF_ZONES,
  DropOffCategory,
  DropOffZone,
  LIVE_LOCATION_PRESETS,
  WALKWAY_EDGES,
  WALKWAY_NODES,
} from '../data/campusData';
import { ComputedRoute } from '../utils/pathfinding';
import { BuildingRig, buildCampusBuilding } from './buildingBuilders';
import { createProceduralTextures, ProceduralTextureSet } from './proceduralTextures';

export interface ScreenLabelItem {
  id: string;
  kind: 'building' | 'dropoff' | 'room' | 'user' | 'entrance' | 'landmark';
  code: string;
  title: string;
  sub?: string;
  category?: DropOffCategory;
  x: number;
  y: number;
  visible: boolean;
  selected?: boolean;
  accent?: string;
}

export interface SceneInteractionCallbacks {
  onSelectBuilding: (buildingId: string | null) => void;
  onSelectRoom: (buildingId: string, floor: number, roomId: string) => void;
  onSelectDropOff: (zoneId: string) => void;
  onMoveUserLocation?: (pos: [number, number, number]) => void;
  onLabelsUpdate: (labels: ScreenLabelItem[]) => void;
  onContextStatusChange?: (lost: boolean) => void;
}

interface DropOffRig {
  zone: DropOffZone;
  group: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  anchorPos: THREE.Vector3;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _dayBg = new THREE.Color('#EDF1F5');
const _duskBg = new THREE.Color('#0E1624');
const _curBg = new THREE.Color('#EDF1F5');

function getDropOffColor(category: DropOffCategory): number {
  switch (category) {
    case 'bus':
      return 0xe31837;
    case 'car':
      return 0x1a73e8;
    case 'accessibility':
      return 0x0ea5e9;
    case 'delivery':
      return 0xd97706;
  }
}

function getDropOffBadgeCode(category: DropOffCategory): string {
  switch (category) {
    case 'bus':
      return 'BUS';
    case 'car':
      return 'CAR';
    case 'accessibility':
      return 'ACC';
    case 'delivery':
      return 'DEL';
  }
}

export class CampusSceneManager {
  private container: HTMLElement;
  private callbacks: SceneInteractionCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private textures!: ProceduralTextureSet;
  private isSoftwareGl = false;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private buildingRigs: Map<string, BuildingRig> = new Map();
  private dropOffRigs: DropOffRig[] = [];
  private landmarkAnchors: {
    id: string;
    code: string;
    name: string;
    pos: THREE.Vector3;
  }[] = [];

  private routeGroup = new THREE.Group();
  private routeTracerBeads: THREE.Mesh[] = [];
  private activeRouteCurve: THREE.CurvePath<THREE.Vector3> | null = null;
  private activeRouteData: ComputedRoute | null = null;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;
  private hoveredBuildingId: string | null = null;

  // Interactive scene state
  private selectedBuildingId: string | null = null;
  private selectedDropOffId: string | null = null;
  private dropOffFilter: DropOffCategory | 'all' = 'all';
  private indoorBuildingId: string | null = null;
  private activeFloor: number | null = null;
  private explodeFloors = true;
  private selectedRoomId: string | null = null;
  private lightingMode: 'day' | 'dusk' = 'day';
  private duskMix = 0;
  private allBuildings3D = false;
  private pickLocationMode = false;

  // Live User Location marker
  private userLocationGroup = new THREE.Group();
  private userLivePos = new THREE.Vector3(...LIVE_LOCATION_PRESETS[0].pos);
  private userTargetPos = new THREE.Vector3(...LIVE_LOCATION_PRESETS[0].pos);
  private userHeadingRad = LIVE_LOCATION_PRESETS[0].headingRad;
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Smooth camera transition targets (start in 2D Plan centered on Accolade West & East)
  private camTransitionActive = false;
  private camTargetPos = new THREE.Vector3(9.5, 52, 20);
  private camTargetLook = new THREE.Vector3(9.5, 0, 9.5);

  private frameId = 0;
  private disposed = false;
  private lastTickTime = performance.now();
  private elapsedSeconds = 0;

  constructor(container: HTMLElement, callbacks: SceneInteractionCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.init();
  }

  private detectSoftwareWebGL(): boolean {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private init(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.scene = new THREE.Scene();
    this.scene.background = _dayBg.clone();
    this.scene.fog = new THREE.FogExp2('#EDF1F5', 0.0032);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 340);
    // Crisp 2D top-down overview of Accolade West (93) & Accolade East (92)
    this.camera.position.set(9.5, 52, 20);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.minPolarAngle = 0.04;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 95;
    this.controls.target.set(9.5, 0, 9.5);

    this.controls.addEventListener('start', () => {
      this.camTransitionActive = false;
    });

    this.raycaster.layers.set(1);

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy()
    );

    this.setupLighting();
    this.buildCampusGroundsAndRoads();
    this.buildLandmarks();
    this.buildBuildings();
    this.buildDropOffZones();
    this.buildFoliage();
    this.buildLiveUserMarker();

    this.scene.add(this.routeGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTickTime = performance.now();
    this.tick();
  }

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 0.72);
    this.hemiLight.position.set(0, 90, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 1.55);
    this.sunLight.position.set(42, 62, 38);
    this.sunLight.target.position.set(9.5, 0, 10);
    this.scene.add(this.sunLight.target);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 160;
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.48);
    this.rimLight.position.set(-40, 32, -45);
    this.scene.add(this.rimLight);
  }

  private buildCampusGroundsAndRoads(): void {
    // Horizon terrain base
    const outerGround = new THREE.Mesh(
      new THREE.CircleGeometry(180, 64),
      new THREE.MeshStandardMaterial({
        color: 0xd9e2d5,
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.09;
    outerGround.receiveShadow = true;
    this.scene.add(outerGround);

    // Accolade Precinct Plaza Surface
    const campusPad = new THREE.Mesh(
      new THREE.BoxGeometry(84, 0.16, 68),
      new THREE.MeshStandardMaterial({
        map: this.textures.plazaPaverMap,
        color: 0xf1f5f9,
        roughness: 0.84,
        metalness: 0.03,
      })
    );
    campusPad.position.set(12, -0.08, 8);
    campusPad.receiveShadow = true;
    this.scene.add(campusPad);

    // Real YorkU Keele Road Network (Steeles, Keele, Ian Macdonald, The Pond Rd, etc.)
    const arterialMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const campusRoadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadAsphaltMap,
      color: 0x475569,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const transitRoadMat = new THREE.MeshStandardMaterial({
      color: 0x3b495e,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadDashMat = new THREE.LineDashedMaterial({
      color: 0xf8fafc,
      dashSize: 1.4,
      gapSize: 1.4,
      transparent: true,
      opacity: 0.55,
    });

    for (const road of CAMPUS_ROADS) {
      const mat =
        road.kind === 'arterial'
          ? arterialMat
          : road.kind === 'transit'
          ? transitRoadMat
          : campusRoadMat;

      for (let i = 0; i < road.points.length - 1; i++) {
        const p1 = new THREE.Vector3(...road.points[i]);
        const p2 = new THREE.Vector3(...road.points[i + 1]);
        const len = p1.distanceTo(p2);
        if (len < 0.2) continue;

        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);

        const segMesh = new THREE.Mesh(
          new THREE.BoxGeometry(road.width, 0.04, len + road.width * 0.45),
          mat
        );
        segMesh.position.set(mid.x, road.points[i][1] - 0.015, mid.z);
        segMesh.rotation.y = angle;
        segMesh.receiveShadow = true;
        this.scene.add(segMesh);

        const dashGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(p1.x, road.points[i][1] + 0.015, p1.z),
          new THREE.Vector3(p2.x, road.points[i][1] + 0.015, p2.z),
        ]);
        const dashLine = new THREE.Line(dashGeo, roadDashMat);
        dashLine.computeLineDistances();
        this.scene.add(dashLine);
      }
    }

    // Organized Campus Pedestrian Walkway Network (Campus Walk, Library Lane, etc.)
    const nodeMap = new Map(WALKWAY_NODES.map((n) => [n.id, n]));
    const promenadeMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const walkwayBorderMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const centerLineMat = new THREE.LineDashedMaterial({
      color: 0x475569,
      dashSize: 1.0,
      gapSize: 0.8,
      transparent: true,
      opacity: 0.65,
    });

    for (const edge of WALKWAY_EDGES) {
      const n1 = nodeMap.get(edge.from);
      const n2 = nodeMap.get(edge.to);
      if (!n1 || !n2) continue;

      const p1 = new THREE.Vector3(n1.pos[0], 0.04, n1.pos[2]);
      const p2 = new THREE.Vector3(n2.pos[0], 0.04, n2.pos[2]);
      const len = p1.distanceTo(p2);
      if (len < 0.2) continue;

      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);

      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(edge.width + 0.4, 0.03, len + 0.45),
        walkwayBorderMat
      );
      curb.position.set(mid.x, 0.03, mid.z);
      curb.rotation.y = angle;
      curb.receiveShadow = true;
      this.scene.add(curb);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(edge.width, 0.05, len + 0.35),
        promenadeMat
      );
      strip.position.set(mid.x, 0.045, mid.z);
      strip.rotation.y = angle;
      strip.receiveShadow = true;
      this.scene.add(strip);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(p1.x, 0.08, p1.z),
        new THREE.Vector3(p2.x, 0.08, p2.z),
      ]);
      const guideLine = new THREE.Line(lineGeo, centerLineMat);
      guideLine.computeLineDistances();
      this.scene.add(guideLine);
    }

    const nodeDiscGeo = new THREE.CylinderGeometry(1.4, 1.4, 0.055, 18);
    for (const n of WALKWAY_NODES) {
      if (n.id.startsWith('b-') || n.id.startsWith('drop-')) continue;
      const disc = new THREE.Mesh(nodeDiscGeo, promenadeMat);
      disc.position.set(n.pos[0], 0.048, n.pos[2]);
      disc.receiveShadow = true;
      this.scene.add(disc);
    }
  }

  private buildLandmarks(): void {
    for (const lm of CAMPUS_LANDMARKS) {
      if (lm.kind === 'pond') {
        const pondMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(lm.size[0] * 0.5, lm.size[0] * 0.52, 0.14, 28),
          new THREE.MeshPhysicalMaterial({
            color: 0x38bdf8,
            roughness: 0.1,
            metalness: 0.12,
            clearcoat: 1.0,
          })
        );
        pondMesh.scale.set(1, 1, lm.size[1] / lm.size[0]);
        pondMesh.position.set(lm.position[0], 0.08, lm.position[2]);
        this.scene.add(pondMesh);
      } else if (lm.kind === 'common' || lm.kind === 'woodlot' || lm.kind === 'field') {
        const geo =
          lm.shape === 'oval'
            ? new THREE.CylinderGeometry(lm.size[0] * 0.5, lm.size[0] * 0.5, 0.1, 32)
            : new THREE.BoxGeometry(lm.size[0], 0.1, lm.size[1]);
        const mesh = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            map: this.textures.grassQuadMap,
            color: new THREE.Color(lm.color),
            roughness: 0.9,
          })
        );
        if (lm.shape === 'oval') {
          mesh.scale.set(1, 1, lm.size[1] / lm.size[0]);
        }
        mesh.position.set(lm.position[0], 0.04, lm.position[2]);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      } else if (lm.kind === 'subway') {
        // Composite Subway Station Pavilion (YorkU 100 / Pioneer Village 101)
        const grp = new THREE.Group();
        grp.position.set(lm.position[0], 0, lm.position[2]);

        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(lm.size[0] * 0.5, lm.size[0] * 0.54, 0.4, 24),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 })
        );
        base.scale.set(1, 1, lm.size[1] / lm.size[0]);
        base.position.y = 0.2;
        grp.add(base);

        const roof = new THREE.Mesh(
          new THREE.CylinderGeometry(lm.size[0] * 0.46, lm.size[0] * 0.48, 0.35, 24),
          new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            roughness: 0.35,
            metalness: 0.65,
          })
        );
        roof.scale.set(1, 1, lm.size[1] / lm.size[0]);
        roof.position.y = (lm.height ?? 3.2) - 0.3;
        grp.add(roof);

        const beaconRing = new THREE.Mesh(
          new THREE.CylinderGeometry(lm.size[0] * 0.4, lm.size[0] * 0.4, 0.3, 24),
          new THREE.MeshStandardMaterial({
            color: 0xe31837,
            emissive: 0xe31837,
            emissiveIntensity: 0.4,
          })
        );
        beaconRing.scale.set(1, 1, lm.size[1] / lm.size[0]);
        beaconRing.position.y = (lm.height ?? 3.2) * 0.55;
        grp.add(beaconRing);

        this.scene.add(grp);
        this.landmarkAnchors.push({
          id: lm.id,
          code: lm.id === 'yorku-subway-100' ? 'TTC 100' : 'TTC 101',
          name: lm.id === 'yorku-subway-100' ? 'YorkU Subway' : 'Pioneer Village',
          pos: new THREE.Vector3(lm.position[0], 3.8, lm.position[2]),
        });
      } else if (lm.kind === 'garage') {
        const gMat = new THREE.MeshStandardMaterial({
          color: 0xdbe2ea,
          roughness: 0.8,
        });
        const garage = new THREE.Mesh(
          new THREE.BoxGeometry(lm.size[0], 0.45, lm.size[1]),
          gMat
        );
        garage.position.set(lm.position[0], 0.22, lm.position[2]);
        garage.receiveShadow = true;
        this.scene.add(garage);

        const edge = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(lm.size[0], 0.45, lm.size[1])),
          new THREE.LineBasicMaterial({ color: 0x64748b })
        );
        edge.position.copy(garage.position);
        this.scene.add(edge);
      } else if (lm.kind === 'context') {
        // Subtle low-profile neighboring building footprint for geographic context
        const h = lm.height ?? 1.8;
        const ctxMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.88,
          metalness: 0.04,
          transparent: true,
          opacity: 0.72,
        });
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(lm.size[0], h * 0.28, lm.size[1]),
          ctxMat
        );
        block.position.set(lm.position[0], (h * 0.28) / 2, lm.position[2]);
        block.receiveShadow = true;
        this.scene.add(block);

        const ctxEdge = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(lm.size[0], h * 0.28, lm.size[1])),
          new THREE.LineBasicMaterial({
            color: 0x94a3b8,
            transparent: true,
            opacity: 0.55,
          })
        );
        ctxEdge.position.copy(block.position);
        this.scene.add(ctxEdge);
      }
    }
  }

  private buildDropOffZones(): void {
    const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.65,
    });
    const glassCanopyMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.58,
      roughness: 0.12,
    });

    for (const zone of DROP_OFF_ZONES) {
      const catColor = getDropOffColor(zone.category);
      const group = new THREE.Group();
      group.position.set(zone.position[0], 0, zone.position[2]);
      group.rotation.y = zone.facingRad;

      // 1. Layby concrete apron
      const apron = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 2.6), padMat);
      apron.position.y = 0.06;
      apron.receiveShadow = true;
      group.add(apron);

      // 2. Category-coded curb paint stripe (crimson bus, blue car, sky accessible, amber delivery)
      const beaconMat = new THREE.MeshStandardMaterial({
        color: catColor,
        emissive: catColor,
        emissiveIntensity: 0.38,
        roughness: 0.3,
      });
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.15, 0.45), beaconMat);
      stripe.position.set(0, 0.08, 1.15);
      group.add(stripe);

      // 3. Category architectural totem / shelter
      if (zone.category === 'bus') {
        const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), darkSteelMat);
        post1.position.set(-1.6, 1.15, -0.6);
        group.add(post1);

        const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), darkSteelMat);
        post2.position.set(1.6, 1.15, -0.6);
        group.add(post2);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.7), glassCanopyMat);
        roof.position.set(0, 2.3, -0.2);
        group.add(roof);
      } else if (zone.category === 'delivery') {
        const dockWall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.2, 0.55), darkSteelMat);
        dockWall.position.set(0, 0.65, -0.85);
        group.add(dockWall);

        const bumper = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 0.3), beaconMat);
        bumper.position.set(0, 0.9, -0.52);
        group.add(bumper);
      }

      // Totem sign post (present on all 4 categories for clear silhouette)
      const totem = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.4, 0.35), beaconMat);
      totem.position.set(1.9, 1.25, -0.7);
      group.add(totem);

      // Layer-1 Clickable Hit Proxy
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 3.0, 3.4),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 1.4;
      hit.layers.set(1);
      hit.userData = { kind: 'dropoff', zoneId: zone.id };
      group.add(hit);

      this.scene.add(group);
      this.dropOffRigs.push({
        zone,
        group,
        beaconMat,
        anchorPos: new THREE.Vector3(zone.position[0], 2.5, zone.position[2]),
      });
    }
  }

  private buildLiveUserMarker(): void {
    this.userLocationGroup.position.copy(this.userLivePos);

    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 32),
      new THREE.MeshBasicMaterial({
        color: 0x1a73e8,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.08;
    this.userLocationGroup.add(halo);

    const wedge = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 3.4, 24, 1, -Math.PI * 0.24, Math.PI * 0.48),
      new THREE.MeshBasicMaterial({
        color: 0x1a73e8,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    wedge.rotation.x = -Math.PI / 2;
    wedge.rotation.z = this.userHeadingRad;
    wedge.position.y = 0.1;
    wedge.name = 'user-heading-wedge';
    this.userLocationGroup.add(wedge);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.14, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    rim.position.y = 0.16;
    this.userLocationGroup.add(rim);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 0.18, 24),
      new THREE.MeshBasicMaterial({ color: 0x1a73e8 })
    );
    core.position.y = 0.19;
    this.userLocationGroup.add(core);

    this.scene.add(this.userLocationGroup);
  }

  private buildBuildings(): void {
    for (const b of CAMPUS_BUILDINGS) {
      const rig = buildCampusBuilding(b, this.textures, this.isSoftwareGl);
      this.buildingRigs.set(b.id, rig);
      this.scene.add(rig.root);
    }
  }

  private buildFoliage(): void {
    // Precinct landscaping around Harry W. Arthurs Common and perimeter parks
    const treePositions: [number, number, number][] = [];
    const addGrove = (cx: number, cz: number, w: number, d: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const ox = (((i * 37) % 100) / 100 - 0.5) * w;
        const oz = (((i * 53) % 100) / 100 - 0.5) * d;
        treePositions.push([cx + ox, cz + oz, 0.72 + ((i * 11) % 6) * 0.03]);
      }
    };
    addGrove(4.5, -2.5, 4.5, 7, 5); // West edge of Common
    addGrove(15.5, -2.5, 4.5, 7, 5); // East edge of Common
    addGrove(-11, 12, 5, 10, 6); // West plaza trees
    addGrove(29, 25, 8, 8, 6); // SE corner trees
    addGrove(30, -18, 10, 6, 5); // NE perimeter trees

    const count = treePositions.length;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.25, 1.6, 8);
    trunkGeo.translate(0, 0.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    trunks.castShadow = !this.isSoftwareGl;

    const canopyGeo = new THREE.DodecahedronGeometry(1.3, 1);
    canopyGeo.translate(0, 2.45, 0);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.02,
    });
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
    canopies.castShadow = !this.isSoftwareGl;
    canopies.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const palette = [
      new THREE.Color('#4E9F68'),
      new THREE.Color('#5DAE74'),
      new THREE.Color('#3F8C58'),
      new THREE.Color('#74B87E'),
    ];

    for (let i = 0; i < count; i++) {
      const [tx, tz, sc] = treePositions[i];
      dummy.position.set(tx, 0, tz);
      dummy.rotation.y = (i * 1.1) % (Math.PI * 2);
      dummy.scale.set(sc, sc * (0.92 + (i % 3) * 0.08), sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      canopies.setMatrixAt(i, dummy.matrix);
      canopies.setColorAt(i, palette[i % palette.length]);
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();

    this.scene.add(trunks);
    this.scene.add(canopies);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextStatusChange?.(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextStatusChange?.(false);
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
  };

  private updatePointer(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.pickLocationMode) {
      this.renderer.domElement.style.cursor = 'crosshair';
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    const first = hits.find((h) => h.object.userData?.kind);
    if (first) {
      this.renderer.domElement.style.cursor = 'pointer';
      this.hoveredBuildingId =
        first.object.userData.kind === 'building'
          ? first.object.userData.buildingId
          : null;
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      this.hoveredBuildingId = null;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist > 6) return;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.pickLocationMode) {
      const hitPt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hitPt)) {
        const cx = THREE.MathUtils.clamp(hitPt.x, -18, 38);
        const cz = THREE.MathUtils.clamp(hitPt.z, -18, 32);
        this.callbacks.onMoveUserLocation?.([cx, 0.15, cz]);
      }
      return;
    }

    const hits = this.raycaster.intersectObjects(this.scene.children, true);

    const roomHit = hits.find(
      (h) =>
        h.object.userData?.kind === 'room' &&
        h.object.userData.buildingId === this.indoorBuildingId
    );
    if (roomHit) {
      const { buildingId, floor, roomId } = roomHit.object.userData;
      this.callbacks.onSelectRoom(buildingId, floor, roomId);
      return;
    }

    const hit = hits.find((h) => h.object.userData?.kind);
    if (!hit) {
      if (!this.indoorBuildingId) {
        this.callbacks.onSelectBuilding(null);
      }
      return;
    }

    const ud = hit.object.userData;
    if (ud.kind === 'dropoff') {
      this.callbacks.onSelectDropOff(ud.zoneId);
    } else if (ud.kind === 'building') {
      this.callbacks.onSelectBuilding(ud.buildingId);
    }
  };

  // Public API for React State Synchronization
  public setSelectedBuilding(buildingId: string | null): void {
    this.selectedBuildingId = buildingId;
    if (buildingId && !this.indoorBuildingId) {
      const rig = this.buildingRigs.get(buildingId);
      if (rig) {
        this.camTargetLook.set(
          rig.data.position[0],
          rig.data.height * 0.38,
          rig.data.position[2]
        );
        this.camTargetPos.set(
          rig.data.position[0] + 13,
          rig.data.height + 11,
          rig.data.position[2] + 17
        );
        this.camTransitionActive = true;
      }
    }
  }

  public setSelectedDropOff(zoneId: string | null): void {
    this.selectedDropOffId = zoneId;
  }

  public setDropOffFilter(category: DropOffCategory | 'all'): void {
    this.dropOffFilter = category;
    for (const rig of this.dropOffRigs) {
      const active = category === 'all' || rig.zone.category === category;
      rig.group.scale.setScalar(active ? 1.0 : 0.65);
      rig.beaconMat.emissiveIntensity = active ? 0.45 : 0.08;
    }
  }

  public focusDropOff(zoneId: string): void {
    const rig = this.dropOffRigs.find((r) => r.zone.id === zoneId);
    if (!rig) return;
    this.selectedDropOffId = zoneId;
    this.camTargetLook.set(rig.zone.position[0], 1.2, rig.zone.position[2]);
    this.camTargetPos.set(
      rig.zone.position[0] + 15,
      20,
      rig.zone.position[2] + 18
    );
    this.camTransitionActive = true;
  }

  public setIndoorView(
    buildingId: string | null,
    activeFloor: number | null,
    explodeFloors: boolean
  ): void {
    const changedBuilding = this.indoorBuildingId !== buildingId;
    this.indoorBuildingId = buildingId;
    this.activeFloor = activeFloor;
    this.explodeFloors = explodeFloors;

    if (buildingId && changedBuilding) {
      const rig = this.buildingRigs.get(buildingId);
      if (rig) {
        this.camTargetLook.set(
          rig.data.position[0],
          7.0,
          rig.data.position[2]
        );
        this.camTargetPos.set(
          rig.data.position[0] + 18,
          21,
          rig.data.position[2] + 21
        );
        this.camTransitionActive = true;
      }
    }
    this.rebuildRouteMesh();
  }

  public setSelectedRoom(roomId: string | null): void {
    this.selectedRoomId = roomId;
  }

  public focusRoom(buildingId: string, floor: number, room: CampusRoom): void {
    const rig = this.buildingRigs.get(buildingId);
    if (!rig) return;
    const fObj = rig.floors.find((f) => f.level === floor);
    const explodeOffset = this.explodeFloors ? (floor - 1) * 3.4 : 0;
    const targetY = (fObj ? fObj.baseY : (floor - 1) * 4.5) + explodeOffset + 1.2;

    this.camTargetLook.set(
      rig.data.position[0] + room.localPos[0],
      targetY,
      rig.data.position[2] + room.localPos[1]
    );
    this.camTargetPos.set(
      rig.data.position[0] + room.localPos[0] + 13,
      targetY + 12,
      rig.data.position[2] + room.localPos[1] + 15
    );
    this.camTransitionActive = true;
  }

  public setAllBuildings3D(enabled: boolean): void {
    this.allBuildings3D = enabled;
    if (!this.selectedBuildingId && !this.indoorBuildingId) {
      this.resetOverview();
    }
  }

  public setPickLocationMode(enabled: boolean): void {
    this.pickLocationMode = enabled;
    this.renderer.domElement.style.cursor = enabled ? 'crosshair' : 'grab';
  }

  public setLiveUserLocation(
    pos: [number, number, number],
    headingRad?: number
  ): void {
    this.userTargetPos.set(pos[0], 0.15, pos[2]);
    if (typeof headingRad === 'number') {
      this.userHeadingRad = headingRad;
      const wedge = this.userLocationGroup.getObjectByName('user-heading-wedge');
      if (wedge) wedge.rotation.z = headingRad;
    }
  }

  public focusPointOnMap(point: [number, number, number]): void {
    this.camTargetLook.set(point[0], point[1], point[2]);
    this.camTargetPos.set(point[0] + 10, point[1] + 15, point[2] + 13);
    this.camTransitionActive = true;
  }

  public resetOverview(): void {
    if (this.allBuildings3D) {
      this.camTargetLook.set(9.5, 2.5, 11.5);
      this.camTargetPos.set(27, 25, 36);
    } else {
      this.camTargetLook.set(9.5, 0, 9.5);
      this.camTargetPos.set(9.5, 52, 20);
    }
    this.camTransitionActive = true;
  }

  public setLightingMode(mode: 'day' | 'dusk'): void {
    this.lightingMode = mode;
  }

  public setActiveRoute(route: ComputedRoute | null): void {
    this.activeRouteData = route;
    this.rebuildRouteMesh();

    if (route && !this.indoorBuildingId) {
      const firstPt = route.segments[0]?.points[0];
      const sx = firstPt ? firstPt[0] : this.userLivePos.x;
      const sz = firstPt ? firstPt[2] : this.userLivePos.z;
      const b = route.destinationBuilding;
      const midX = (sx + b.position[0]) * 0.5;
      const midZ = (sz + b.position[2]) * 0.5;
      const span = Math.max(18, Math.hypot(sx - b.position[0], sz - b.position[2]) * 1.25);
      this.camTargetLook.set(midX, 1, midZ);
      this.camTargetPos.set(midX + 8, span + 20, midZ + span * 0.65);
      this.camTransitionActive = true;
    }
  }

  private rebuildRouteMesh(): void {
    while (this.routeGroup.children.length > 0) {
      const child = this.routeGroup.children.pop()!;
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }
    this.routeTracerBeads = [];
    this.activeRouteCurve = null;

    const route = this.activeRouteData;
    if (!route) return;

    const allPoints: THREE.Vector3[] = [];
    const explodeLift = (buildingId?: string, floor?: number): number => {
      if (!buildingId || !floor) return 0;
      if (this.indoorBuildingId === buildingId && this.explodeFloors) {
        return (floor - 1) * 3.4;
      }
      return 0;
    };

    const nodeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const nodeRingMat = new THREE.MeshBasicMaterial({ color: 0x1a73e8 });
    const nodeGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.16, 16);
    const nodeRingGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.1, 16);

    for (const seg of route.segments) {
      const segPts: THREE.Vector3[] = [];
      for (const pt of seg.points) {
        const yLift =
          seg.kind === 'indoor' ? explodeLift(seg.buildingId, seg.floor) : 0;
        const vec = new THREE.Vector3(pt[0], pt[1] + yLift, pt[2]);
        segPts.push(vec);
        if (
          allPoints.length === 0 ||
          allPoints[allPoints.length - 1].distanceTo(vec) > 0.25
        ) {
          allPoints.push(vec);
        }
      }

      if (segPts.length >= 2) {
        const segPath = new THREE.CurvePath<THREE.Vector3>();
        for (let i = 0; i < segPts.length - 1; i++) {
          segPath.add(new THREE.LineCurve3(segPts[i], segPts[i + 1]));
        }

        const segColor = seg.kind === 'outdoor' ? 0x1a73e8 : 0xe31837;

        const tubeGeo = new THREE.TubeGeometry(segPath, 64, 0.32, 10, false);
        const tubeMat = new THREE.MeshStandardMaterial({
          color: segColor,
          emissive: segColor,
          emissiveIntensity: 0.4,
          roughness: 0.25,
        });
        this.routeGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

        if (seg.kind === 'outdoor') {
          for (let i = 1; i < segPts.length - 1; i++) {
            const p = segPts[i];
            const ring = new THREE.Mesh(nodeRingGeo, nodeRingMat);
            ring.position.set(p.x, p.y + 0.18, p.z);
            this.routeGroup.add(ring);

            const dot = new THREE.Mesh(nodeGeo, nodeMat);
            dot.position.set(p.x, p.y + 0.22, p.z);
            this.routeGroup.add(dot);
          }
        }
      }
    }

    if (allPoints.length < 2) return;

    const fullPath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < allPoints.length - 1; i++) {
      fullPath.add(new THREE.LineCurve3(allPoints[i], allPoints[i + 1]));
    }
    this.activeRouteCurve = fullPath;

    const endPt = allPoints[allPoints.length - 1];
    const pinMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 1.9, 16),
      new THREE.MeshStandardMaterial({
        color: 0xe31837,
        emissive: 0xe31837,
        emissiveIntensity: 0.55,
      })
    );
    pinMesh.rotation.x = Math.PI;
    pinMesh.position.set(endPt.x, endPt.y + 1.5, endPt.z);
    this.routeGroup.add(pinMesh);

    const beadGeo = new THREE.SphereGeometry(0.34, 12, 12);
    const beadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.95,
    });
    for (let i = 0; i < 10; i++) {
      const bead = new THREE.Mesh(beadGeo, beadMat);
      this.routeGroup.add(bead);
      this.routeTracerBeads.push(bead);
    }
  }

  private updateBuildingsAndCutaway(dt: number): void {
    const dampFactor = 1 - Math.exp(-8 * dt);

    for (const [id, rig] of this.buildingRigs.entries()) {
      const isIndoor = this.indoorBuildingId === id;
      const isSelected = this.selectedBuildingId === id;
      const isHovered = this.hoveredBuildingId === id;

      const show3D = this.allBuildings3D || isSelected || isIndoor;
      const targetScaleY = show3D ? 1.0 : 0.008;
      rig.exteriorGroup.scale.y = THREE.MathUtils.lerp(
        rig.exteriorGroup.scale.y,
        targetScaleY,
        dampFactor
      );
      rig.exteriorGroup.visible = rig.exteriorGroup.scale.y > 0.025 || show3D;
      rig.planGroup.visible = !isIndoor;

      const targetExtOpacity = isIndoor ? 0.11 : 1.0;
      for (const mat of rig.exteriorMaterials) {
        const currentOp = mat.opacity;
        const nextOp = THREE.MathUtils.lerp(currentOp, targetExtOpacity, dampFactor);
        const shouldBeTransparent = nextOp < 0.98;
        if (mat.transparent !== shouldBeTransparent) {
          mat.transparent = shouldBeTransparent;
          mat.depthWrite = !shouldBeTransparent;
          mat.needsUpdate = true;
        }
        mat.opacity = nextOp;

        if (mat.emissiveMap) {
          mat.emissiveIntensity = THREE.MathUtils.lerp(
            mat.emissiveIntensity,
            isIndoor ? 0.02 : this.duskMix * 0.85 + 0.05,
            dampFactor
          );
        }
      }

      for (const gMat of rig.glassMaterials) {
        const baseGlassOp = this.isSoftwareGl ? 0.55 : 0.92;
        gMat.opacity = THREE.MathUtils.lerp(
          gMat.opacity,
          isIndoor ? 0.08 : baseGlassOp,
          dampFactor
        );
      }

      const ringMat = rig.highlightRing.material as THREE.MeshBasicMaterial;
      const targetRingOp = isIndoor ? 0.7 : isSelected ? 0.82 : isHovered ? 0.45 : 0;
      ringMat.opacity = THREE.MathUtils.lerp(ringMat.opacity, targetRingOp, dampFactor);

      rig.floorsContainer.visible = isIndoor;
      rig.hitProxy.layers.set(isIndoor ? 2 : 1);

      if (isIndoor) {
        for (const f of rig.floors) {
          const floorVisible =
            this.activeFloor === null || this.activeFloor === f.level;
          f.group.visible = floorVisible;

          const explodeLift =
            this.explodeFloors && this.activeFloor === null
              ? (f.level - 1) * 3.4
              : 0;
          const targetY = f.baseY + explodeLift;
          f.group.position.y = THREE.MathUtils.lerp(
            f.group.position.y,
            targetY,
            dampFactor
          );

          for (const rm of f.rooms) {
            const roomSelected = this.selectedRoomId === rm.room.id;
            const rMat = rm.mesh.material as THREE.MeshStandardMaterial;
            rMat.opacity = THREE.MathUtils.lerp(
              rMat.opacity,
              roomSelected ? 0.72 : 0.34,
              dampFactor
            );
            rMat.emissiveIntensity = roomSelected ? 0.45 : 0.08;
            rMat.emissive.copy(rm.baseColor);
          }
        }
      }
    }
  }

  private updateAtmosphere(dt: number): void {
    const targetDusk = this.lightingMode === 'dusk' ? 1 : 0;
    this.duskMix = THREE.MathUtils.lerp(
      this.duskMix,
      targetDusk,
      1 - Math.exp(-4 * dt)
    );

    _curBg.copy(_dayBg).lerp(_duskBg, this.duskMix);
    (this.scene.background as THREE.Color).copy(_curBg);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_curBg);
    }

    this.sunLight.intensity = THREE.MathUtils.lerp(1.55, 0.42, this.duskMix);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.72, 0.34, this.duskMix);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.48, 0.95, this.duskMix);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.08, 1.22, this.duskMix);
  }

  private updateRouteTracers(): void {
    if (!this.activeRouteCurve || this.routeTracerBeads.length === 0) return;
    const count = this.routeTracerBeads.length;
    for (let i = 0; i < count; i++) {
      const u = (this.elapsedSeconds * 0.22 + i / count) % 1;
      const pt = this.activeRouteCurve.getPointAt(u);
      this.routeTracerBeads[i].position.copy(pt);
    }
  }

  private emitProjectedLabels(): void {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const project = (worldPos: THREE.Vector3) => {
      _proj.copy(worldPos).project(this.camera);
      const visible = _proj.z < 1 && _proj.z > -1;
      return {
        x: ((_proj.x + 1) / 2) * width,
        y: (-(_proj.y - 1) / 2) * height,
        visible,
      };
    };

    const labels: ScreenLabelItem[] = [];

    // 1. Campus Buildings
    for (const [id, rig] of this.buildingRigs.entries()) {
      if (this.indoorBuildingId === id) continue;
      const anchor =
        rig.exteriorGroup.scale.y > 0.3 ? rig.anchorWorld : rig.planAnchorWorld;
      const p = project(anchor);
      if (p.visible) {
        labels.push({
          id: `b-${id}`,
          kind: 'building',
          code: rig.data.code,
          title: rig.data.shortName,
          x: p.x,
          y: p.y,
          visible: true,
          selected: this.selectedBuildingId === id,
          accent: rig.data.accentColor,
        });
      }

      const showEntrances =
        this.selectedBuildingId === id ||
        this.hoveredBuildingId === id ||
        this.activeRouteData?.destinationBuilding.id === id;
      if (showEntrances) {
        for (const ent of rig.data.entrances) {
          _v1.set(ent.worldPos[0], 1.2, ent.worldPos[2]);
          const ep = project(_v1);
          if (ep.visible) {
            labels.push({
              id: `e-${ent.id}`,
              kind: 'entrance',
              code: 'ENTRY',
              title: ent.label,
              x: ep.x,
              y: ep.y,
              visible: true,
            });
          }
        }
      }
    }

    // 2. Subway Landmarks
    if (!this.indoorBuildingId) {
      for (const lm of this.landmarkAnchors) {
        const p = project(lm.pos);
        if (p.visible) {
          labels.push({
            id: `lm-${lm.id}`,
            kind: 'landmark',
            code: lm.code,
            title: lm.name,
            x: p.x,
            y: p.y,
            visible: true,
          });
        }
      }
    }

    // 3. Drop-Off & Pick-Up Bays (Buses, Cars, Accessibility, Delivery)
    if (!this.indoorBuildingId) {
      for (const rig of this.dropOffRigs) {
        if (this.dropOffFilter !== 'all' && rig.zone.category !== this.dropOffFilter) {
          continue;
        }
        const p = project(rig.anchorPos);
        if (p.visible) {
          labels.push({
            id: `d-${rig.zone.id}`,
            kind: 'dropoff',
            code: getDropOffBadgeCode(rig.zone.category),
            title: rig.zone.shortLabel,
            category: rig.zone.category,
            x: p.x,
            y: p.y,
            visible: true,
            selected: this.selectedDropOffId === rig.zone.id,
          });
        }
      }
    }

    // 4. Live User Location Pin
    {
      _v1.copy(this.userLivePos);
      _v1.y += 1.4;
      const up = project(_v1);
      if (up.visible) {
        labels.push({
          id: 'user-live',
          kind: 'user',
          code: 'GPS',
          title: 'You',
          x: up.x,
          y: up.y,
          visible: true,
        });
      }
    }

    // 5. Indoor Rooms when inspecting a building's cutaway
    if (this.indoorBuildingId) {
      const rig = this.buildingRigs.get(this.indoorBuildingId);
      if (rig) {
        for (const f of rig.floors) {
          if (!f.group.visible) continue;
          for (const rm of f.rooms) {
            _v1.set(
              rig.data.position[0] + rm.room.localPos[0],
              f.group.position.y + 2.35,
              rig.data.position[2] + rm.room.localPos[1]
            );
            const p = project(_v1);
            if (p.visible) {
              labels.push({
                id: `r-${rm.room.id}`,
                kind: 'room',
                code: rm.room.code,
                title: rm.room.name,
                sub: `L${f.level}`,
                x: p.x,
                y: p.y,
                visible: true,
                selected: this.selectedRoomId === rm.room.id,
              });
            }
          }
        }
      }
    }

    this.callbacks.onLabelsUpdate(labels);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTickTime) / 1000);
    this.lastTickTime = now;
    this.elapsedSeconds += dt;

    if (this.camTransitionActive) {
      const k = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(this.camTargetPos, k);
      this.controls.target.lerp(this.camTargetLook, k);
      if (
        this.camera.position.distanceTo(this.camTargetPos) < 0.15 &&
        this.controls.target.distanceTo(this.camTargetLook) < 0.15
      ) {
        this.camTransitionActive = false;
      }
    }

    this.userLivePos.lerp(this.userTargetPos, 1 - Math.exp(-9 * dt));
    this.userLocationGroup.position.copy(this.userLivePos);

    this.controls.update();
    this.updateBuildingsAndCutaway(dt);
    this.updateAtmosphere(dt);
    this.updateRouteTracers();

    this.renderer.render(this.scene, this.camera);
    this.emitProjectedLabels();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);

    this.controls.dispose();
    this.textures.dispose();

    this.scene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.LineSegments ||
        obj instanceof THREE.Line
      ) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
