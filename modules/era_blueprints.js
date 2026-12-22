export const ERA_INFO = [
  { id: 0, name: 'Primitive', subtitle: 'Campfire & Timber Huts', targetPop: 6, themeColor: '#d97706' },
  { id: 1, name: 'Village', subtitle: 'Timber Cottages & Plaza', targetPop: 10, themeColor: '#b45309' },
  { id: 2, name: 'Industrial', subtitle: 'Brick Workshops & Chimneys', targetPop: 13, themeColor: '#dc2626' },
  { id: 3, name: 'Modern', subtitle: 'Apartments & Solar Arrays', targetPop: 16, themeColor: '#2563eb' },
  { id: 4, name: 'Space Age', subtitle: 'Geodesic Domes & Launch Pad', targetPop: 18, themeColor: '#06b6d4' },
  { id: 5, name: 'Gaia Era', subtitle: 'Mother Tree & Living Spires', targetPop: 20, themeColor: '#10b981' }
];

function treeHash(cx, cz) {
  let h = Math.imul(cx + 4096, 374761393) ^ Math.imul(cz + 4096, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function placeVoxelTree(world, cx, cz, variant = 'oak', id = null) {
  if (!world.inBounds(cx, cz)) return false;
  const h = world.getHeight(cx, cz);
  if (h <= world.seaLevel + 1 || h >= 26) return false;

  // Strict 5x5 clearance so trees never overlap buildings, roads, or neighboring trees
  const blockedOcc = ['building', 'solar', 'landmark', 'plaza', 'road', 'tree'];
  for (let ox = -2; ox <= 2; ox++) {
    for (let oz = -2; oz <= 2; oz++) {
      const nx = cx + ox;
      const nz = cz + oz;
      if (!world.inBounds(nx, nz)) return false;
      if (blockedOcc.includes(world.getOccupancy(nx, nz))) return false;
    }
  }

  const treeId = id ?? `tree_${cx}_${cz}_${variant}`;
  world.reserveRect(cx, cz, cx, cz, 'tree', treeId);
  world.trees.push({ id: treeId, cx, cz, variant });

  if (variant === 'oak') {
    const trunkH = 5 + (treeHash(cx, cz) & 1);
    for (let y = 1; y <= trunkH; y++) {
      world.setVoxel(cx, h + y, cz, 'wood_trunk', treeId);
    }
    const layers = [
      { dy: trunkH - 1, r: 2 },
      { dy: trunkH, r: 3 },
      { dy: trunkH + 1, r: 2 },
      { dy: trunkH + 2, r: 1 }
    ];
    const hasBlossom = ((cx * 17 + cz * 31) & 7) === 0;
    for (const { dy, r } of layers) {
      for (let ox = -r; ox <= r; ox++) {
        for (let oz = -r; oz <= r; oz++) {
          if (ox * ox + oz * oz > r * r + 1) continue;
          const bType = hasBlossom && ((ox + oz + dy) & 3) === 0 ? 'blossom' : 'leaves_oak';
          world.setVoxel(cx + ox, h + dy, cz + oz, bType, treeId);
        }
      }
    }
  } else if (variant === 'pine') {
    const trunkH = 6 + (treeHash(cx, cz) % 3);
    for (let y = 1; y <= trunkH; y++) {
      world.setVoxel(cx, h + y, cz, 'wood_trunk', treeId);
    }
    const layers = [
      { dy: trunkH - 3, r: 3 },
      { dy: trunkH - 1, r: 2 },
      { dy: trunkH + 1, r: 1 },
      { dy: trunkH + 2, r: 0 }
    ];
    for (const { dy, r } of layers) {
      for (let ox = -r; ox <= r; ox++) {
        for (let oz = -r; oz <= r; oz++) {
          if (Math.abs(ox) + Math.abs(oz) <= r + (r > 1 ? 1 : 0)) {
            world.setVoxel(cx + ox, h + dy, cz + oz, 'leaves_pine', treeId);
            if (r >= 2 && Math.abs(ox) + Math.abs(oz) <= r) {
              world.setVoxel(cx + ox, h + dy + 1, cz + oz, 'leaves_pine', treeId);
            }
          }
        }
      }
    }
  } else {
    const trunkH = 6 + ((treeHash(cx, cz) >> 3) & 1);
    for (let y = 1; y <= trunkH; y++) {
      world.setVoxel(cx, h + y, cz, 'bark_mother', treeId);
    }
    for (let dy = 0; dy <= 2; dy++) {
      const r = dy === 0 ? 3 : dy === 1 ? 2 : 1;
      for (let ox = -r; ox <= r; ox++) {
        for (let oz = -r; oz <= r; oz++) {
          if (ox * ox + oz * oz <= r * r + 1) {
            world.setVoxel(cx + ox, h + trunkH + dy, cz + oz, 'leaves_gaia', treeId);
          }
        }
      }
    }
    const crystalOffsets = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    for (const [ox, oz] of crystalOffsets) {
      world.setVoxel(cx + ox, h + trunkH - 1, cz + oz, 'gaia_crystal', treeId);
    }
  }

  return true;
}

export function populateInitialForest(world, era = 0, count = 82) {
  let placed = 0;
  let attempts = 0;
  let seed = 1337 + era * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  while (placed < count && attempts < 2200) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const r = 27 + rand() * 22;
    const cx = Math.round(Math.cos(angle) * r);
    const cz = Math.round(Math.sin(angle) * r);
    if (!world.inBounds(cx, cz)) continue;
    const h = world.getHeight(cx, cz);
    if (h <= world.seaLevel + 1 || h >= 25) continue;
    const variant = era === 5 ? (rand() < 0.55 ? 'gaia' : 'oak') : (rand() < 0.55 ? 'oak' : 'pine');
    if (placeVoxelTree(world, cx, cz, variant)) {
      placed++;
    }
  }
  return placed;
}

export function buildEraTown(world, era) {
  world.clearTag('town_');
  for (const t of [...world.trees]) {
    if (Math.hypot(t.cx, t.cz) <= 26) {
      world.clearTag(t.id);
    }
  }

  const baseY = 12;
  world.flattenArea(0, 0, 24, baseY);
  world.townCenter = { x: 0, y: baseY + 1, z: 0 };

  const structures = [];
  const emitters = [];
  const lightPositions = [];

  const addRect = (id, kind, x0, z0, x1, z1, topY) => {
    if (!world.canPlaceRect(x0, z0, x1, z1, ['land'])) return false;
    world.reserveRect(x0, z0, x1, z1, kind, id);
    structures.push({ id, kind, era, x0, z0, x1, z1, topY });
    return true;
  };

  // Build cross avenues cell-by-cell, skipping central landmark square [cx0..cx1, cz0..cz1]
  const buildCrossRoads = (centerHalf = 3) => {
    const roadId = 'town_road';
    const isCenter = (x, z) => x >= -centerHalf && x <= centerHalf - 1 && z >= -centerHalf && z <= centerHalf - 1;
    const addRoadCell = (x, z) => {
      if (!world.inBounds(x, z)) return;
      if (isCenter(x, z)) return;
      if (world.getOccupancy(x, z) !== 'land') return;
      world.setOccupancy(x, z, 'road', roadId);
      world.setVoxel(x, baseY, z, 'road', roadId);
      world.roadCells.push({ x, y: baseY, z, tag: roadId });
    };
    // North-South & East-West avenues (4 cells = 2.0 world units wide)
    for (let z = -20; z <= 19; z++) {
      for (let x = -2; x <= 1; x++) addRoadCell(x, z);
    }
    for (let x = -20; x <= 19; x++) {
      for (let z = -2; z <= 1; z++) addRoadCell(x, z);
    }
    // Ring loop around the central landmark so villagers walk smoothly around it
    const rMin = -centerHalf - 2;
    const rMax = centerHalf + 1;
    for (let x = rMin; x <= rMax; x++) {
      addRoadCell(x, rMin);
      addRoadCell(x, rMin + 1);
      addRoadCell(x, rMax - 1);
      addRoadCell(x, rMax);
    }
    for (let z = rMin; z <= rMax; z++) {
      addRoadCell(rMin, z);
      addRoadCell(rMin + 1, z);
      addRoadCell(rMax - 1, z);
      addRoadCell(rMax, z);
    }
  };

  // Dedicated 1x1 sidewalk street lanterns (never intersecting roads or building footprints)
  const placeLanterns = (coords, postType = 'iron', headType = 'lantern_post', lightColor = 0xffc857) => {
    coords.forEach(([lx, lz], i) => {
      const lid = `town_lamp_${i}`;
      if (!addRect(lid, 'landmark', lx, lz, lx, lz, baseY + 6)) return;
      for (let y = baseY + 1; y <= baseY + 5; y++) {
        world.setVoxel(lx, y, lz, postType, lid);
      }
      world.setVoxel(lx, baseY + 6, lz, headType, lid);
      lightPositions.push({ x: lx, y: baseY + 6, z: lz, color: lightColor, intensity: 2.4, distance: 15 });
    });
  };

  // Helper: solid-walled voxel house with recessed door, glowing exterior windows, and pitched roof
  const buildPitchedHouse = (id, x0, z0, x1, z1, wallH, wallType, cornerType, roofType, winType = 'window_warm', withChimney = false) => {
    if (!addRect(id, 'building', x0, z0, x1, z1, baseY + wallH + 4)) return false;
    const mx = Math.floor((x0 + x1) / 2);
    const mz = Math.floor((z0 + z1) / 2);

    // Foundation & floor
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        world.setVoxel(x, baseY + 1, z, 'cobble', id);
      }
    }
    // Solid walls + timber/brick corners + recessed doorway + glowing exterior windows on all 4 facades
    for (let y = baseY + 2; y <= baseY + wallH; y++) {
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          const onEdge = x === x0 || x === x1 || z === z0 || z === z1;
          if (!onEdge) continue;
          const isCorner = (x === x0 || x === x1) && (z === z0 || z === z1);
          // Doorway facing town center
          const doorOnSouth = mz < 0;
          const isDoor = ((doorOnSouth && z === z1) || (!doorOnSouth && z === z0)) && Math.abs(x - mx) <= 0 && y <= baseY + 3;
          if (isDoor) continue;

          // Exterior glowing windows at eye/upper level
          const isWinY = (y === baseY + 3 || (wallH >= 7 && y === baseY + 6));
          const isWinX = (z === z0 || z === z1) && !isCorner && Math.abs(x - mx) === 2;
          const isWinZ = (x === x0 || x === x1) && !isCorner && (z === mz || Math.abs(z - mz) === 2);

          if (isWinY && (isWinX || isWinZ)) {
            world.setVoxel(x, y, z, winType, id);
          } else {
            world.setVoxel(x, y, z, isCorner ? cornerType : wallType, id);
          }
        }
      }
    }
    // Stepped pitched roof
    const halfSpan = Math.floor((z1 - z0) / 2);
    for (let step = 0; step <= halfSpan; step++) {
      const ry = baseY + wallH + 1 + step;
      for (let x = x0; x <= x1; x++) {
        for (let z = z0 + step; z <= z1 - step; z++) {
          world.setVoxel(x, ry, z, roofType, id);
        }
      }
    }
    if (withChimney) {
      const cx = x0 + 1, cz = z0 + 1;
      for (let y = baseY + wallH + 1; y <= baseY + wallH + halfSpan + 3; y++) {
        world.setVoxel(cx, y, cz, 'brick_chimney', id);
      }
      emitters.push({ kind: 'smoke', x: cx, y: baseY + wallH + halfSpan + 4, z: cz });
    }
    return true;
  };

  // Standard non-overlapping sidewalk lamp positions (strictly outside roads & quadrant lots)
  const standardLamps = [
    [-3, -12], [2, -12],
    [-3, 11],  [2, 11],
    [-12, -3], [11, 2]
  ];

  if (era === 0) {
    // Era 0: Primitive — Central stone campfire ring + 4 timber/thatch huts + torches
    buildCrossRoads(3);
    const campId = 'town_campfire';
    if (addRect(campId, 'landmark', -3, -3, 2, 2, baseY + 3)) {
      for (let x = -3; x <= 2; x++) {
        for (let z = -3; z <= 2; z++) {
          world.setVoxel(x, baseY + 1, z, 'dirt', campId);
          const edge = x === -3 || x === 2 || z === -3 || z === 2;
          if (edge && ((x + z) & 1) === 0) world.setVoxel(x, baseY + 2, z, 'stone', campId);
        }
      }
      for (let x = -1; x <= 0; x++) {
        for (let z = -1; z <= 0; z++) {
          world.setVoxel(x, baseY + 2, z, 'campfire_coal', campId);
        }
      }
      emitters.push({ kind: 'fire', x: 0, y: baseY + 3, z: 0 });
      lightPositions.push({ x: 0, y: baseY + 4, z: 0, color: 0xff8c2b, intensity: 3.4, distance: 18 });
    }

    const huts = [
      [-15, -15, -8, -8],
      [7, -15, 14, -8],
      [-15, 7, -8, 14],
      [7, 7, 14, 14]
    ];
    huts.forEach(([x0, z0, x1, z1], i) => {
      buildPitchedHouse(`town_hut_${i}`, x0, z0, x1, z1, 5, 'planks', 'wood_trunk', 'thatch', 'window_warm', false);
    });
    placeLanterns([[-6, -6], [5, -6], [-6, 5], [5, 5]], 'wood_trunk', 'campfire_coal', 0xff9d3b);

  } else if (era === 1) {
    // Era 1: Village — Cobble plaza & fountain + 6 timber cottages + 6 iron street lanterns
    buildCrossRoads(3);
    const plazaId = 'town_plaza';
    if (addRect(plazaId, 'plaza', -3, -3, 2, 2, baseY + 5)) {
      for (let x = -3; x <= 2; x++) {
        for (let z = -3; z <= 2; z++) {
          world.setVoxel(x, baseY + 1, z, 'cobble', plazaId);
        }
      }
      for (let y = baseY + 2; y <= baseY + 4; y++) {
        world.setVoxel(-1, y, -1, 'stone', plazaId);
        world.setVoxel(0, y, -1, 'stone', plazaId);
        world.setVoxel(-1, y, 0, 'stone', plazaId);
        world.setVoxel(0, y, 0, 'stone', plazaId);
      }
      world.setVoxel(0, baseY + 5, 0, 'lantern', plazaId);
      lightPositions.push({ x: 0, y: baseY + 6, z: 0, color: 0xffc857, intensity: 2.8, distance: 16 });
    }

    const cottages = [
      [-19, -15, -12, -9],
      [-10, -15, -4, -9],
      [6, -15, 13, -9],
      [-19, 8, -12, 14],
      [-10, 8, -4, 14],
      [6, 8, 13, 14]
    ];
    cottages.forEach(([x0, z0, x1, z1], i) => {
      buildPitchedHouse(`town_cottage_${i}`, x0, z0, x1, z1, 5, 'planks', 'wood_trunk', 'roof_red', 'window_warm', i % 2 === 0);
    });
    placeLanterns(standardLamps, 'iron', 'lantern_post', 0xffcb5c);

  } else if (era === 2) {
    // Era 2: Industrial — Central clock monument + 4 brick workshops with tall smoking chimneys + 2 townhouses + 6 gas lamps
    buildCrossRoads(3);
    const clockId = 'town_clock';
    if (addRect(clockId, 'landmark', -3, -3, 2, 2, baseY + 12)) {
      for (let x = -3; x <= 2; x++) {
        for (let z = -3; z <= 2; z++) world.setVoxel(x, baseY + 1, z, 'cobble', clockId);
      }
      for (let y = baseY + 2; y <= baseY + 10; y++) {
        for (let x = -1; x <= 0; x++) {
          for (let z = -1; z <= 0; z++) world.setVoxel(x, y, z, 'brick', clockId);
        }
      }
      world.setVoxel(-1, baseY + 9, -1, 'window_warm', clockId);
      world.setVoxel(0, baseY + 9, 0, 'window_warm', clockId);
      world.setVoxel(-1, baseY + 11, -1, 'lantern_post', clockId);
      world.setVoxel(0, baseY + 11, 0, 'lantern_post', clockId);
      lightPositions.push({ x: 0, y: baseY + 11, z: 0, color: 0xffb347, intensity: 2.8, distance: 16 });
    }

    const workshops = [
      [-19, -16, -11, -9],
      [7, -16, 15, -9],
      [-19, 8, -11, 15],
      [7, 8, 15, 15]
    ];
    workshops.forEach(([x0, z0, x1, z1], i) => {
      const wid = `town_workshop_${i}`;
      if (!buildPitchedHouse(wid, x0, z0, x1, z1, 7, 'brick', 'iron', 'roof_slate', 'window_warm', false)) return;
      // Tall industrial smokestack inside footprint
      const cx = x0 + 1, cz = z0 + 1;
      for (let y = baseY + 8; y <= baseY + 19; y++) {
        world.setVoxel(cx, y, cz, 'brick_chimney', wid);
      }
      emitters.push({ kind: 'smoke', x: cx, y: baseY + 20, z: cz });
    });

    const townhouses = [
      [-9, -16, -4, -9],
      [-9, 8, -4, 15]
    ];
    townhouses.forEach(([x0, z0, x1, z1], i) => {
      buildPitchedHouse(`town_townhouse_${i}`, x0, z0, x1, z1, 7, 'brick_red', 'stone', 'roof_slate', 'window_warm', false);
    });
    placeLanterns(standardLamps, 'iron', 'lantern_post', 0xffaa44);

  } else if (era === 3) {
    // Era 3: Modern — Central park & fountain + 5 modern apartment towers with glowing windows + 2 solar arrays + 6 street lamps
    buildCrossRoads(3);
    const parkId = 'town_park';
    if (addRect(parkId, 'plaza', -3, -3, 2, 2, baseY + 7)) {
      for (let x = -3; x <= 2; x++) {
        for (let z = -3; z <= 2; z++) {
          const isEdge = x === -3 || x === 2 || z === -3 || z === 2;
          world.setVoxel(x, baseY + 1, z, isEdge ? 'sidewalk' : 'grass_block', parkId);
        }
      }
      for (let y = baseY + 2; y <= baseY + 5; y++) world.setVoxel(0, y, 0, 'wood_trunk', parkId);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          world.setVoxel(ox, baseY + 5, oz, 'leaves_oak', parkId);
          world.setVoxel(ox, baseY + 6, oz, 'leaves_oak', parkId);
        }
      }
      world.setVoxel(-2, baseY + 2, -2, 'lantern_post', parkId);
      world.setVoxel(1, baseY + 2, 1, 'lantern_post', parkId);
      lightPositions.push({ x: 0, y: baseY + 5, z: 0, color: 0xffd27d, intensity: 2.6, distance: 16 });
    }

    const apartments = [
      { x0: -19, z0: -18, x1: -12, z1: -11, h: 15 },
      { x0: -10, z0: -18, x1: -4,  z1: -11, h: 12 },
      { x0: 6,   z0: -18, x1: 13,  z1: -11, h: 17 },
      { x0: -19, z0: 8,   x1: -12, z1: 15,  h: 14 },
      { x0: 6,   z0: 8,   x1: 13,  z1: 15,  h: 13 }
    ];
    apartments.forEach((ap, i) => {
      const aid = `town_apartment_${i}`;
      if (!addRect(aid, 'building', ap.x0, ap.z0, ap.x1, ap.z1, baseY + ap.h + 1)) return;
      for (let x = ap.x0; x <= ap.x1; x++) {
        for (let z = ap.z0; z <= ap.z1; z++) {
          world.setVoxel(x, baseY + 1, z, 'concrete', aid);
          world.setVoxel(x, baseY + ap.h, z, 'roof_slate', aid);
        }
      }
      // Solid concrete/glass exterior facades with bright warm & cool lit windows
      for (let y = baseY + 2; y < baseY + ap.h; y++) {
        const isFloorBand = (y - baseY) % 3 === 1;
        for (let x = ap.x0; x <= ap.x1; x++) {
          for (let z = ap.z0; z <= ap.z1; z++) {
            const onEdge = x === ap.x0 || x === ap.x1 || z === ap.z0 || z === ap.z1;
            if (!onEdge) continue;
            const isCorner = (x === ap.x0 || x === ap.x1) && (z === ap.z0 || z === ap.z1);
            if (isCorner || isFloorBand) {
              world.setVoxel(x, y, z, 'concrete', aid);
            } else {
              const slot = (x + z + y * 3 + i) % 5;
              const blk = slot === 0 || slot === 2 ? 'window_warm' : slot === 4 ? 'window_cool' : 'glass';
              world.setVoxel(x, y, z, blk, aid);
            }
          }
        }
      }
      // Rooftop beacon / mechanical accent
      world.setVoxel(ap.x0 + 1, baseY + ap.h + 1, ap.z0 + 1, 'solar_frame', aid);
      world.setVoxel(ap.x1 - 1, baseY + ap.h + 1, ap.z1 - 1, 'lantern', aid);
    });

    const solars = [
      [-10, 8, -4, 13],
      [15, -16, 19, -11]
    ];
    solars.forEach(([x0, z0, x1, z1], i) => {
      const sid = `town_solar_${i}`;
      if (!addRect(sid, 'solar', x0, z0, x1, z1, baseY + 3)) return;
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          world.setVoxel(x, baseY + 1, z, 'solar_frame', sid);
          const tiltY = baseY + 2 + ((z - z0) % 2);
          world.setVoxel(x, tiltY, z, 'solar_pv', sid);
        }
      }
    });
    placeLanterns(standardLamps, 'iron', 'lantern_post', 0xffd26a);

  } else if (era === 4) {
    // Era 4: Space Age — Central geodesic dome + rocket launchpad + 3 hab modules + solar arrays + cyan street lamps
    buildCrossRoads(4);
    const domeId = 'town_space_dome';
    if (addRect(domeId, 'landmark', -4, -4, 3, 3, baseY + 10)) {
      for (let x = -4; x <= 3; x++) {
        for (let z = -4; z <= 3; z++) {
          const d = Math.hypot(x + 0.5, z + 0.5);
          if (d <= 4.1) world.setVoxel(x, baseY + 1, z, 'metal_white', domeId);
        }
      }
      for (let dy = 1; dy <= 7; dy++) {
        const r = Math.sqrt(Math.max(0, 16 - dy * dy * 0.34));
        for (let x = -4; x <= 3; x++) {
          for (let z = -4; z <= 3; z++) {
            const d = Math.hypot(x + 0.5, z + 0.5);
            if (d <= r && d >= r - 1.15) {
              const blk = (dy % 2 === 0 && ((x + z) & 1) === 0) ? 'window_cool' : dy === 7 ? 'cyan_beacon' : 'metal_white';
              world.setVoxel(x, baseY + 1 + dy, z, blk, domeId);
            }
          }
        }
      }
      world.setVoxel(0, baseY + 9, 0, 'cyan_beacon', domeId);
      lightPositions.push({ x: 0, y: baseY + 9, z: 0, color: 0x38e8ff, intensity: 3.0, distance: 18 });
    }

    // Rocket launchpad in NE quadrant
    const padId = 'town_launchpad';
    if (addRect(padId, 'landmark', 7, -18, 16, -9, baseY + 24)) {
      for (let x = 7; x <= 16; x++) {
        for (let z = -18; z <= -9; z++) {
          world.setVoxel(x, baseY + 1, z, 'concrete', padId);
        }
      }
      // Gantry tower
      for (let y = baseY + 2; y <= baseY + 20; y++) {
        world.setVoxel(8, y, -16, 'iron', padId);
        world.setVoxel(9, y, -16, 'iron', padId);
        if (y % 4 === 0) {
          world.setVoxel(10, y, -15, 'iron', padId);
          world.setVoxel(11, y, -14, 'iron', padId);
        }
      }
      // Rocket body centered at (12, -13)
      for (let y = baseY + 3; y <= baseY + 21; y++) {
        const isTop = y >= baseY + 19;
        for (let ox = 0; ox <= (isTop ? 0 : 1); ox++) {
          for (let oz = 0; oz <= (isTop ? 0 : 1); oz++) {
            const blk = y === baseY + 3 ? 'campfire_coal' : y === baseY + 15 ? 'cyan_beacon' : 'metal_white';
            world.setVoxel(12 + ox, y, -14 + oz, blk, padId);
          }
        }
      }
      emitters.push({ kind: 'fire', x: 12, y: baseY + 3, z: -14 });
      lightPositions.push({ x: 12, y: baseY + 5, z: -14, color: 0xff8c2b, intensity: 2.6, distance: 15 });
    }

    const habs = [
      [-18, -17, -11, -10],
      [-18, 8, -11, 15],
      [7, 8, 14, 15]
    ];
    habs.forEach(([x0, z0, x1, z1], i) => {
      const hid = `town_hab_${i}`;
      if (!addRect(hid, 'building', x0, z0, x1, z1, baseY + 10)) return;
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          world.setVoxel(x, baseY + 1, z, 'metal_white', hid);
          world.setVoxel(x, baseY + 9, z, 'metal_white', hid);
        }
      }
      for (let y = baseY + 2; y <= baseY + 8; y++) {
        for (let x = x0; x <= x1; x++) {
          for (let z = z0; z <= z1; z++) {
            if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
            const isWin = (y === baseY + 4 || y === baseY + 6) && ((x + z) % 2 === 0);
            world.setVoxel(x, y, z, isWin ? 'window_cool' : 'metal_white', hid);
          }
        }
      }
      world.setVoxel(Math.floor((x0 + x1) / 2), baseY + 10, Math.floor((z0 + z1) / 2), 'cyan_beacon', hid);
    });
    placeLanterns(standardLamps, 'metal_white', 'cyan_beacon', 0x38e8ff);

  } else {
    // Era 5: Gaia Era — Towering Mother Tree + 4 living crystal spires + 6 bioluminescent lanterns
    buildCrossRoads(3);
    const motherId = 'town_mother_tree';
    if (addRect(motherId, 'landmark', -3, -3, 2, 2, baseY + 22)) {
      for (let x = -3; x <= 2; x++) {
        for (let z = -3; z <= 2; z++) {
          world.setVoxel(x, baseY + 1, z, 'grass_block', motherId);
        }
      }
      // Sculpted Mother Tree trunk
      for (let y = baseY + 2; y <= baseY + 15; y++) {
        const rad = y < baseY + 5 ? 2 : 1;
        for (let x = -rad; x <= rad - 1; x++) {
          for (let z = -rad; z <= rad - 1; z++) {
            const blk = (y % 3 === 0 && (x === -rad || z === -rad)) ? 'gaia_vine' : 'bark_mother';
            world.setVoxel(x, y, z, blk, motherId);
          }
        }
      }
      // Wide luminous canopy
      for (let dy = 0; dy <= 5; dy++) {
        const r = dy === 0 ? 4 : dy <= 2 ? 5 : dy === 3 ? 4 : dy === 4 ? 3 : 1;
        for (let ox = -r; ox <= r; ox++) {
          for (let oz = -r; oz <= r; oz++) {
            if (ox * ox + oz * oz > r * r + 1) continue;
            const blk = ((ox * ox + oz * oz >= r * r - 2) && ((ox + oz + dy) & 3) === 0) ? 'gaia_crystal' : 'leaves_gaia';
            world.setVoxel(ox, baseY + 15 + dy, oz, blk, motherId);
          }
        }
      }
      emitters.push({ kind: 'gaia', x: 0, y: baseY + 18, z: 0 });
      lightPositions.push({ x: 0, y: baseY + 14, z: 0, color: 0xc76bff, intensity: 3.4, distance: 20 });
    }

    const spires = [
      [-17, -17, -11, -11],
      [7, -17, 13, -11],
      [-17, 8, -11, 14],
      [7, 8, 13, 14]
    ];
    spires.forEach(([x0, z0, x1, z1], i) => {
      const sid = `town_spire_${i}`;
      const spireH = 14 + (i % 2) * 3;
      if (!addRect(sid, 'building', x0, z0, x1, z1, baseY + spireH + 2)) return;
      const mx = Math.floor((x0 + x1) / 2);
      const mz = Math.floor((z0 + z1) / 2);
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) world.setVoxel(x, baseY + 1, z, 'gaia_stone', sid);
      }
      for (let y = baseY + 2; y <= baseY + spireH; y++) {
        const shrink = y > baseY + spireH - 4 ? 1 : 0;
        for (let x = x0 + shrink; x <= x1 - shrink; x++) {
          for (let z = z0 + shrink; z <= z1 - shrink; z++) {
            const onEdge = x === x0 + shrink || x === x1 - shrink || z === z0 + shrink || z === z1 - shrink;
            if (!onEdge) continue;
            const isWin = (y % 3 === 0) && (x === mx || z === mz);
            const isVine = !isWin && ((x + y + z) % 5 === 0);
            world.setVoxel(x, y, z, isWin ? 'window_warm' : isVine ? 'gaia_vine' : 'gaia_stone', sid);
          }
        }
      }
      world.setVoxel(mx, baseY + spireH + 1, mz, 'gaia_crystal', sid);
      world.setVoxel(mx, baseY + spireH + 2, mz, 'gaia_crystal', sid);
      emitters.push({ kind: 'gaia', x: mx, y: baseY + spireH + 3, z: mz });
      lightPositions.push({ x: mx, y: baseY + spireH + 1, z: mz, color: 0xb66bff, intensity: 2.2, distance: 14 });
    });
    placeLanterns(standardLamps, 'bark_mother', 'gaia_crystal', 0xd580ff);
  }

  return { structures, emitters, lightPositions };
}
