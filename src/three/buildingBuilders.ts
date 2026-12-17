import * as THREE from 'three';
import { CampusBuilding, CampusRoom } from '../data/campusData';
import { ProceduralTextureSet } from './proceduralTextures';

export interface RoomMeshHandle {
  room: CampusRoom;
  mesh: THREE.Mesh;
  beacon: THREE.Mesh;
  baseColor: THREE.Color;
}

export interface FloorGroupHandle {
  level: number;
  baseY: number;
  group: THREE.Group;
  rooms: RoomMeshHandle[];
}

export interface BuildingRig {
  data: CampusBuilding;
  root: THREE.Group;
  planGroup: THREE.Group;
  exteriorGroup: THREE.Group;
  exteriorMaterials: THREE.MeshStandardMaterial[];
  glassMaterials: THREE.MeshPhysicalMaterial[];
  floorsContainer: THREE.Group;
  floors: FloorGroupHandle[];
  hitProxy: THREE.Mesh;
  highlightRing: THREE.Mesh;
  anchorWorld: THREE.Vector3;
  planAnchorWorld: THREE.Vector3;
}

function createRoomCategoryColor(category: CampusRoom['category']): number {
  switch (category) {
    case 'lecture':
      return 0x2563eb;
    case 'lab':
      return 0x0ea5e9;
    case 'event':
      return 0xe31837;
    case 'study':
      return 0x10b981;
    case 'amenity':
      return 0xd97706;
    case 'transit':
      return 0x7c3aed;
  }
}

export function buildCampusBuilding(
  building: CampusBuilding,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): BuildingRig {
  const root = new THREE.Group();
  root.position.set(building.position[0], 0, building.position[2]);
  root.name = `building-${building.id}`;

  const exteriorGroup = new THREE.Group();
  root.add(exteriorGroup);

  const exteriorMaterials: THREE.MeshStandardMaterial[] = [];
  const glassMaterials: THREE.MeshPhysicalMaterial[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(building.primaryColor),
    roughness: 0.78,
    metalness: 0.08,
  });
  exteriorMaterials.push(stoneMat);

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.72,
  });
  exteriorMaterials.push(darkTrimMat);

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(building.accentColor),
    roughness: 0.38,
    metalness: 0.52,
  });
  exteriorMaterials.push(accentMat);

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    map: textures.facadeWindowMap,
    emissiveMap: textures.facadeEmissiveMap,
    emissive: new THREE.Color(0xffb74d),
    emissiveIntensity: 0.05,
    roughness: 0.18,
    metalness: 0.35,
  });
  exteriorMaterials.push(windowMat);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 0.92,
    ior: 1.5,
    clearcoat: 0.9,
  });
  glassMaterials.push(glassMat);

  const [fw, fd] = building.footprint;
  const h = building.height;

  // Ground contact shadow & architectural stone plinth (common grounding)
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(fw * 1.45, fd * 1.45),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(fw + 1.4, 0.45, fd + 1.4),
    stoneMat
  );
  plinth.position.y = 0.225;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  exteriorGroup.add(plinth);

  // Build bespoke 6-10 part architecture per building style
  if (building.style === 'rotunda') {
    // Vari Hall: Cylindrical fluted rotunda + cantilevered ring canopy + oculus skylight + colonnade
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(fw * 0.44, fw * 0.46, h * 0.78, 36),
      windowMat
    );
    drum.position.y = 0.45 + (h * 0.78) / 2;
    drum.castShadow = true;
    drum.receiveShadow = true;
    exteriorGroup.add(drum);

    const upperRing = new THREE.Mesh(
      new THREE.CylinderGeometry(fw * 0.52, fw * 0.5, 1.4, 36),
      stoneMat
    );
    upperRing.position.y = h * 0.84;
    upperRing.castShadow = true;
    exteriorGroup.add(upperRing);

    const canopyToroid = new THREE.Mesh(
      new THREE.TorusGeometry(fw * 0.49, 0.45, 12, 42),
      accentMat
    );
    canopyToroid.rotation.x = Math.PI / 2;
    canopyToroid.position.y = h * 0.89;
    exteriorGroup.add(canopyToroid);

    const skylightDome = new THREE.Mesh(
      new THREE.SphereGeometry(fw * 0.34, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42),
      glassMat
    );
    skylightDome.position.y = h * 0.82;
    exteriorGroup.add(skylightDome);

    // 10 radial structural colonnade piers
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, h * 0.82, 12),
        stoneMat
      );
      col.position.set(
        Math.cos(ang) * (fw * 0.47),
        0.45 + (h * 0.82) / 2,
        Math.sin(ang) * (fw * 0.47)
      );
      col.castShadow = true;
      exteriorGroup.add(col);
    }

    // South subway entrance canopy
    const portal = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 4.2, 3.2),
      darkTrimMat
    );
    portal.position.set(0, 2.5, fw * 0.45);
    portal.castShadow = true;
    exteriorGroup.add(portal);
  } else if (building.style === 'spire') {
    // Scott Knowledge Spire: Terraced brutalist-modern reading volumes + vertical stone fins + lantern
    const lowerMass = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.96, h * 0.38, fd * 0.94),
      stoneMat
    );
    lowerMass.position.y = 0.45 + (h * 0.38) / 2;
    lowerMass.castShadow = true;
    lowerMass.receiveShadow = true;
    exteriorGroup.add(lowerMass);

    const midGlazing = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.84, h * 0.34, fd * 0.82),
      windowMat
    );
    midGlazing.position.set(-0.6, h * 0.56, 0);
    midGlazing.castShadow = true;
    exteriorGroup.add(midGlazing);

    const upperCantilever = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.72, h * 0.28, fd * 0.74),
      stoneMat
    );
    upperCantilever.position.set(1.2, h * 0.86, -0.4);
    upperCantilever.castShadow = true;
    exteriorGroup.add(upperCantilever);

    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.36, 2.2, fd * 0.42),
      glassMat
    );
    lantern.position.set(1.2, h + 1.0, -0.4);
    exteriorGroup.add(lantern);

    // Vertical architectural concrete fins along south face
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, h * 0.72, 0.9),
        darkTrimMat
      );
      fin.position.set(i * 2.6, 0.45 + (h * 0.72) / 2, fd * 0.46);
      fin.castShadow = true;
      exteriorGroup.add(fin);
    }
  } else if (building.style === 'crystal') {
    // Bergeron Engineering: Faceted angled copper-and-glass cloud over glass base
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.9, h * 0.42, fd * 0.86),
      windowMat
    );
    podium.position.y = 0.45 + (h * 0.42) / 2;
    podium.castShadow = true;
    exteriorGroup.add(podium);

    // Sculpted beveled diamond cloud upper mass
    const cloudShape = new THREE.Shape();
    cloudShape.moveTo(-fw * 0.48, -fd * 0.34);
    cloudShape.lineTo(0, -fd * 0.48);
    cloudShape.lineTo(fw * 0.48, -fd * 0.22);
    cloudShape.lineTo(fw * 0.42, fd * 0.44);
    cloudShape.lineTo(-fw * 0.36, fd * 0.42);
    cloudShape.closePath();

    const cloudGeo = new THREE.ExtrudeGeometry(cloudShape, {
      depth: h * 0.48,
      bevelEnabled: true,
      bevelThickness: 1.1,
      bevelSize: 0.9,
      bevelSegments: 2,
    });
    cloudGeo.rotateX(-Math.PI / 2);
    const upperCloud = new THREE.Mesh(cloudGeo, stoneMat);
    upperCloud.position.y = h * 0.46;
    upperCloud.castShadow = true;
    exteriorGroup.add(upperCloud);

    // Angled diagrid copper ribs
    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, h * 0.56, fd * 0.92),
        accentMat
      );
      rib.position.set(i * 3.6, h * 0.68, 0);
      rib.rotation.z = 0.14;
      exteriorGroup.add(rib);
    }
  } else if (building.style === 'cantilever') {
    // Lassonde: Twin offset lab bars + upper skybridge + cedar louvers
    const eastBar = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.44, h * 0.92, fd * 0.92),
      windowMat
    );
    eastBar.position.set(fw * 0.24, 0.45 + (h * 0.92) / 2, 0);
    eastBar.castShadow = true;
    exteriorGroup.add(eastBar);

    const westBar = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.44, h * 0.68, fd * 0.92),
      stoneMat
    );
    westBar.position.set(-fw * 0.24, 0.45 + (h * 0.68) / 2, 0);
    westBar.castShadow = true;
    exteriorGroup.add(westBar);

    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.96, h * 0.24, fd * 0.52),
      darkTrimMat
    );
    bridge.position.set(0, h * 0.84, 0);
    bridge.castShadow = true;
    exteriorGroup.add(bridge);

    // Horizontal brise-soleil louver blades
    for (let lvl = 1; lvl <= 4; lvl++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(fw * 0.98, 0.22, fd * 0.96),
        accentMat
      );
      fin.position.y = lvl * 2.8;
      exteriorGroup.add(fin);
    }
  } else if (building.style === 'curved') {
    // Second Student Centre: Curved cedar/stone pavilion + glass wrap + rooftop terrace
    const baseDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(fw * 0.48, fw * 0.5, h * 0.48, 28),
      windowMat
    );
    baseDrum.scale.set(1, 1, fd / fw);
    baseDrum.position.y = 0.45 + (h * 0.48) / 2;
    baseDrum.castShadow = true;
    exteriorGroup.add(baseDrum);

    const midTimber = new THREE.Mesh(
      new THREE.CylinderGeometry(fw * 0.44, fw * 0.46, h * 0.36, 28),
      stoneMat
    );
    midTimber.scale.set(1, 1, fd / fw);
    midTimber.position.y = h * 0.68;
    midTimber.castShadow = true;
    exteriorGroup.add(midTimber);

    const roofHalo = new THREE.Mesh(
      new THREE.CylinderGeometry(fw * 0.51, fw * 0.51, 0.65, 28),
      accentMat
    );
    roofHalo.scale.set(1, 1, fd / fw);
    roofHalo.position.y = h * 0.88;
    exteriorGroup.add(roofHalo);

    const greenDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(fw * 0.36, fw * 0.36, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.85 })
    );
    greenDeck.scale.set(1, 1, fd / fw);
    greenDeck.position.y = h * 0.92;
    exteriorGroup.add(greenDeck);
  } else if (building.style === 'courtyard') {
    // Schulich: Twin limestone & bronze wings connected by glass wintergarden atrium
    const leftWing = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.34, h * 0.95, fd * 0.92),
      stoneMat
    );
    leftWing.position.set(-fw * 0.31, 0.45 + (h * 0.95) / 2, 0);
    leftWing.castShadow = true;
    exteriorGroup.add(leftWing);

    const rightWing = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.34, h * 0.95, fd * 0.92),
      stoneMat
    );
    rightWing.position.set(fw * 0.31, 0.45 + (h * 0.95) / 2, 0);
    rightWing.castShadow = true;
    exteriorGroup.add(rightWing);

    const wintergarden = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.36, h * 0.78, fd * 0.76),
      glassMat
    );
    wintergarden.position.set(0, 0.45 + (h * 0.78) / 2, 0);
    exteriorGroup.add(wintergarden);

    const penthouseBar = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.86, 1.8, fd * 0.36),
      darkTrimMat
    );
    penthouseBar.position.set(0, h + 0.4, -fd * 0.22);
    penthouseBar.castShadow = true;
    exteriorGroup.add(penthouseBar);

    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 1.02, 0.45, fd * 0.96),
      accentMat
    );
    cornice.position.y = h * 0.96;
    exteriorGroup.add(cornice);
  } else if (building.style === 'conservatory') {
    // Life Sciences: Stepped biophilic conservatory with living green roof terraces
    const stepMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.85,
      metalness: 0.05,
    });
    exteriorMaterials.push(stepMat);

    for (let t = 0; t < 3; t++) {
      const ratio = 1 - t * 0.18;
      const tierH = h * 0.31;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(fw * ratio, tierH, fd * ratio),
        t === 1 ? windowMat : stoneMat
      );
      tier.position.set(0, 0.45 + t * tierH + tierH / 2, -t * 0.9);
      tier.castShadow = true;
      tier.receiveShadow = true;
      exteriorGroup.add(tier);

      const turfCap = new THREE.Mesh(
        new THREE.BoxGeometry(fw * ratio * 0.94, 0.28, fd * ratio * 0.94),
        stepMat
      );
      turfCap.position.set(0, 0.45 + (t + 1) * tierH + 0.14, -t * 0.9);
      exteriorGroup.add(turfCap);
    }

    const greenhousePeak = new THREE.Mesh(
      new THREE.ConeGeometry(fw * 0.28, 3.2, 4),
      glassMat
    );
    greenhousePeak.rotation.y = Math.PI / 4;
    greenhousePeak.position.set(0, h + 1.4, -1.8);
    exteriorGroup.add(greenhousePeak);
  } else if (building.style === 'brutalist') {
    // Ross Building & Central Square: Twin brutalist concrete towers linked by low glass concourse
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.96, h * 0.28, fd * 0.96),
      windowMat
    );
    podium.position.y = 0.45 + (h * 0.28) / 2;
    podium.castShadow = true;
    podium.receiveShadow = true;
    exteriorGroup.add(podium);

    const northTower = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.78, h * 0.72, fd * 0.34),
      stoneMat
    );
    northTower.position.set(0, 0.45 + h * 0.28 + (h * 0.72) / 2, -fd * 0.25);
    northTower.castShadow = true;
    exteriorGroup.add(northTower);

    const southTower = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.78, h * 0.64, fd * 0.34),
      stoneMat
    );
    southTower.position.set(0, 0.45 + h * 0.28 + (h * 0.64) / 2, fd * 0.25);
    southTower.castShadow = true;
    exteriorGroup.add(southTower);

    const skyLink = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.42, h * 0.22, fd * 0.56),
      glassMat
    );
    skyLink.position.set(0, h * 0.55, 0);
    exteriorGroup.add(skyLink);

    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, h * 0.7, fd * 0.36),
        darkTrimMat
      );
      fin.position.set(i * (fw * 0.16), h * 0.62, -fd * 0.25);
      exteriorGroup.add(fin);
    }
  } else if (building.style === 'arcade') {
    // Accolade & York Lanes: Long glass-vaulted galleria arcade + rhythmic stone bays
    const baseHall = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.96, h * 0.64, fd * 0.92),
      stoneMat
    );
    baseHall.position.y = 0.45 + (h * 0.64) / 2;
    baseHall.castShadow = true;
    baseHall.receiveShadow = true;
    exteriorGroup.add(baseHall);

    const glassSpine = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.88, h * 0.26, fd * 0.42),
      glassMat
    );
    glassSpine.position.set(0, 0.45 + h * 0.74, 0);
    exteriorGroup.add(glassSpine);

    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 1.0, 0.45, fd * 0.95),
      accentMat
    );
    fascia.position.y = h * 0.68;
    exteriorGroup.add(fascia);

    for (let i = -2; i <= 2; i++) {
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, h * 0.72, fd * 0.95),
        darkTrimMat
      );
      pier.position.set(i * (fw * 0.21), 0.45 + (h * 0.72) / 2, 0);
      pier.castShadow = true;
      exteriorGroup.add(pier);
    }
  } else {
    // Tait McKenzie: Parabolic barrel-vault athletic arena + structural steel arches
    const concourse = new THREE.Mesh(
      new THREE.BoxGeometry(fw * 0.96, h * 0.42, fd * 0.94),
      windowMat
    );
    concourse.position.y = 0.45 + (h * 0.42) / 2;
    concourse.castShadow = true;
    exteriorGroup.add(concourse);

    const vault = new THREE.Mesh(
      new THREE.CylinderGeometry(fd * 0.46, fd * 0.46, fw * 0.94, 24, 1, false, 0, Math.PI),
      stoneMat
    );
    vault.rotation.z = Math.PI / 2;
    vault.rotation.y = Math.PI / 2;
    vault.scale.set(1, 0.72, 1);
    vault.position.y = h * 0.42;
    vault.castShadow = true;
    exteriorGroup.add(vault);

    // 5 External Crimson Steel Vault Ribs
    for (let i = -2; i <= 2; i++) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(fd * 0.47, 0.28, 8, 28, Math.PI),
        accentMat
      );
      arch.rotation.y = Math.PI / 2;
      arch.scale.set(1, 0.74, 1);
      arch.position.set(i * (fw * 0.2), h * 0.42, 0);
      exteriorGroup.add(arch);
    }
  }

  // 2D Architectural Plan Plate + Crisp Perimeter Outline (visible on flat 2D map)
  const planGroup = new THREE.Group();
  root.add(planGroup);

  const planGeo =
    building.style === 'rotunda'
      ? new THREE.CylinderGeometry(fw * 0.48, fw * 0.48, 0.22, 36)
      : new THREE.BoxGeometry(fw + 0.6, 0.22, fd + 0.6);
  const planFill = new THREE.Mesh(
    planGeo,
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(building.primaryColor),
      roughness: 0.72,
      metalness: 0.05,
    })
  );
  planFill.position.y = 0.14;
  planFill.receiveShadow = true;
  planGroup.add(planFill);

  const planEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(planGeo),
    new THREE.LineBasicMaterial({
      color: new THREE.Color(building.accentColor),
      transparent: true,
      opacity: 0.85,
    })
  );
  planEdge.position.y = 0.15;
  planGroup.add(planEdge);

  // Explicit Architectural Entrance Portals (always visible in both 2D and 3D!)
  const doorPadMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    emissive: 0x10b981,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const doorCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.6,
  });
  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.3,
    roughness: 0.15,
  });

  for (const ent of building.entrances) {
    const entGroup = new THREE.Group();
    entGroup.position.set(ent.localOffset[0], 0, ent.localOffset[1]);
    entGroup.rotation.y = ent.facingRad;

    // Ground welcome apron + glowing doorway threshold bar (always visible on 2D map & 3D)
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.12, 2.2),
      doorPadMat
    );
    apron.position.set(0, 0.12, 0.8);
    entGroup.add(apron);

    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.7);
    arrowShape.lineTo(-0.55, -0.35);
    arrowShape.lineTo(0.55, -0.35);
    arrowShape.closePath();
    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMesh = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    arrowMesh.position.set(0, 0.24, 0.9);
    entGroup.add(arrowMesh);

    const doorBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.3, 0.4),
      doorGlassMat
    );
    doorBar.position.set(0, 0.2, 0);
    entGroup.add(doorBar);
    root.add(entGroup);

    // 3D Extruded entrance vestibule & canopy inside exteriorGroup
    const entExtrude = new THREE.Group();
    entExtrude.position.set(ent.localOffset[0], 0, ent.localOffset[1]);
    entExtrude.rotation.y = ent.facingRad;

    const portalFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 2.6, 0.55),
      doorCanopyMat
    );
    portalFrame.position.set(0, 1.35, 0);
    entExtrude.add(portalFrame);

    const doorGlaze = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.1, 0.62),
      doorGlassMat
    );
    doorGlaze.position.set(0, 1.15, 0);
    entExtrude.add(doorGlaze);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.26, 1.8),
      doorCanopyMat
    );
    canopy.position.set(0, 2.75, 0.85);
    entExtrude.add(canopy);

    exteriorGroup.add(entExtrude);
  }

  // Subtle selection ring at ground level (hidden until hovered/selected)
  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(fw, fd) * 0.56, Math.max(fw, fd) * 0.62, 48),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(building.accentColor),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.09;
  root.add(highlightRing);

  // Build 3-floor indoor cutaway architecture inside floorsContainer
  const floorsContainer = new THREE.Group();
  floorsContainer.visible = false;
  root.add(floorsContainer);

  const floors: FloorGroupHandle[] = [];
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.75,
    metalness: 0.05,
  });

  const elevatorMat = new THREE.MeshStandardMaterial({
    color: 0xe31837,
    emissive: 0xe31837,
    emissiveIntensity: 0.22,
    roughness: 0.3,
    metalness: 0.4,
  });

  const stairsMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.6,
    metalness: 0.2,
  });

  for (const floorData of building.floors) {
    const fGroup = new THREE.Group();
    fGroup.position.y = floorData.elevation;
    floorsContainer.add(fGroup);

    // Architectural slab with crisp perimeter trim
    const slabW = fw * 0.86;
    const slabD = fd * 0.84;
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(slabW, 0.24, slabD),
      floorMat
    );
    slab.position.y = 0;
    slab.receiveShadow = true;
    fGroup.add(slab);

    const slabEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(slabW, 0.24, slabD)),
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.6 })
    );
    fGroup.add(slabEdges);

    // Elevator core shaft
    const elev = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 2.5, 1.7),
      elevatorMat
    );
    elev.position.set(floorData.elevatorPos[0], 1.35, floorData.elevatorPos[1]);
    fGroup.add(elev);

    // Stairwell core
    const stairs = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 2.2, 1.9),
      stairsMat
    );
    stairs.position.set(floorData.stairsPos[0], 1.2, floorData.stairsPos[1]);
    fGroup.add(stairs);

    // Rooms on this floor
    const roomHandles: RoomMeshHandle[] = [];
    for (const room of floorData.rooms) {
      const catColor = createRoomCategoryColor(room.category);
      const roomGeo = new THREE.BoxGeometry(room.size[0], 1.95, room.size[1]);
      const roomMat = new THREE.MeshStandardMaterial({
        color: catColor,
        transparent: true,
        opacity: 0.34,
        roughness: 0.35,
        metalness: 0.1,
      });
      const roomMesh = new THREE.Mesh(roomGeo, roomMat);
      roomMesh.position.set(room.localPos[0], 1.12, room.localPos[1]);
      roomMesh.layers.enable(1); // Raycastable layer
      roomMesh.userData = {
        kind: 'room',
        buildingId: building.id,
        floor: floorData.level,
        roomId: room.id,
      };
      fGroup.add(roomMesh);

      const roomBorder = new THREE.LineSegments(
        new THREE.EdgesGeometry(roomGeo),
        new THREE.LineBasicMaterial({
          color: catColor,
          transparent: true,
          opacity: 0.88,
        })
      );
      roomBorder.position.copy(roomMesh.position);
      fGroup.add(roomBorder);

      // Floor beacon disc for quick legibility
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.16, 18),
        new THREE.MeshStandardMaterial({
          color: catColor,
          emissive: catColor,
          emissiveIntensity: 0.45,
          roughness: 0.25,
        })
      );
      beacon.position.set(room.localPos[0], 0.22, room.localPos[1]);
      fGroup.add(beacon);

      roomHandles.push({
        room,
        mesh: roomMesh,
        beacon,
        baseColor: new THREE.Color(catColor),
      });
    }

    floors.push({
      level: floorData.level,
      baseY: floorData.elevation,
      group: fGroup,
      rooms: roomHandles,
    });
  }

  // Simplified invisible hit proxy for smooth Layer-1 raycasting on buildings
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(fw + 1.5, h + 1.5, fd + 1.5),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = (h + 1.5) / 2;
  hitProxy.layers.set(1);
  hitProxy.userData = {
    kind: 'building',
    buildingId: building.id,
  };
  root.add(hitProxy);

  return {
    data: building,
    root,
    planGroup,
    exteriorGroup,
    exteriorMaterials,
    glassMaterials,
    floorsContainer,
    floors,
    hitProxy,
    highlightRing,
    anchorWorld: new THREE.Vector3(
      building.position[0],
      building.height + 3.2,
      building.position[2]
    ),
    planAnchorWorld: new THREE.Vector3(
      building.position[0],
      1.6,
      building.position[2]
    ),
  };
}
