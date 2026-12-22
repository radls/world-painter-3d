import * as THREE from 'three';

export const VOXEL_SIZE = 0.5;
export const GRID_SIZE = 144;
export const HALF_GRID = 72;
export const MAX_HEIGHT = 56;
export const SEA_LEVEL = 8;

export const BLOCK_TYPES = {
    deep_water: { color: 0x164a78, category: 'water' },
    shallow_water: { color: 0x3eb8e8, category: 'water' },
    sand: { color: 0xe2cf92, category: 'opaque' },
    grass: { color: 0x73ac3c, category: 'opaque' },
    dirt: { color: 0x8a6b5e, category: 'opaque' },
    forest_soil: { color: 0x6b4b3e, category: 'opaque' },
    stone: { color: 0x949ba3, category: 'opaque' },
    snow: { color: 0xf4f7fb, category: 'opaque' },
    wood_trunk: { color: 0x5c3e32, category: 'opaque' },
    leaves_oak: { color: 0x398b3e, category: 'opaque' },
    leaves_pine: { color: 0x2a6f35, category: 'opaque' },
    leaves_gaia: { color: 0x58b86a, category: 'opaque' },
    thatch: { color: 0xc27a34, category: 'opaque' },
    planks: { color: 0xa68365, category: 'opaque' },
    cobble: { color: 0x7d848b, category: 'opaque' },
    brick: { color: 0x9e4334, category: 'opaque' },
    roof_red: { color: 0xa93c32, category: 'opaque' },
    roof_slate: { color: 0x455a64, category: 'opaque' },
    concrete: { color: 0xcfd8dc, category: 'opaque' },
    glass: { color: 0x7bb8e0, category: 'opaque' },
    road: { color: 0x4a5058, category: 'opaque' },
    sidewalk: { color: 0xb0b8c0, category: 'opaque' },
    solar_frame: { color: 0x37474f, category: 'opaque' },
    solar_pv: { color: 0x1976a8, category: 'opaque' },
    metal_white: { color: 0xe8eef2, category: 'opaque' },
    cyan_beacon: { color: 0x00e5ff, category: 'emissive' },
    campfire_coal: { color: 0xff7711, category: 'emissive' },
    lantern: { color: 0xffdf55, category: 'emissive' },
    window_warm: { color: 0xffc43d, category: 'emissive' },
    window_cool: { color: 0x67d8ff, category: 'emissive' },
    gaia_stone: { color: 0x748e96, category: 'opaque' },
    gaia_vine: { color: 0x42c96b, category: 'emissive' },
    gaia_crystal: { color: 0xc76bff, category: 'emissive' },
    bark_mother: { color: 0x3f2822, category: 'opaque' },
    iron: { color: 0x45545e, category: 'opaque' },
    lantern_post: { color: 0xffe066, category: 'emissive' },
    brick_chimney: { color: 0x7c362c, category: 'opaque' },
    brick_red: { color: 0xb14234, category: 'opaque' },
    grass_block: { color: 0x66b85a, category: 'opaque' },
    oak: { color: 0x6c4c34, category: 'opaque' },
    blossom: { color: 0xf48fb1, category: 'opaque' }
};

export class VoxelWorld {
    constructor(scene) {
        this.scene = scene;
        this.voxelSize = VOXEL_SIZE;
        this.size = GRID_SIZE;
        this.half = HALF_GRID;
        this.maxHeight = MAX_HEIGHT;
        this.seaLevel = SEA_LEVEL;
        this.heights = new Int16Array(GRID_SIZE * GRID_SIZE);
        this.occ = new Array(GRID_SIZE * GRID_SIZE).fill('water');
        this.occOwner = new Array(GRID_SIZE * GRID_SIZE).fill(null);
        this.voxels = new Map();
        this.structures = [];
        this.trees = [];
        this.roadCells = [];
        this.townCenter = { x: 0, y: 13, z: 0 };
        this.opaqueMesh = null;
        this.emissiveMesh = null;
        this.waterMesh = null;
        this.waterUniforms = { uTime: { value: 0 } };
        this.emissiveBoost = 1.0;
        this.lastBuildStats = { totalVoxels: 0, visibleOpaque: 0, visibleEmissive: 0, visibleWater: 0, drawCalls: 0 };
        this.dirty = true;
    }

    idx(x, z) {
        return (z + this.half) * this.size + (x + this.half);
    }

    inBounds(x, z) {
        return x >= -this.half && x < this.size - this.half && z >= -this.half && z < this.size - this.half;
    }

    key(x, y, z) {
        return `${x},${y},${z}`;
    }

    gridToWorld(g) {
        return (g + 0.5) * this.voxelSize;
    }

    worldToGrid(w) {
        return Math.floor(w / this.voxelSize);
    }

    getHeight(x, z) {
        const gx = Math.round(x), gz = Math.round(z);
        if (!this.inBounds(gx, gz)) return 0;
        return this.heights[this.idx(gx, gz)];
    }

    getSurfaceY(worldX, worldZ) {
        const gx = this.worldToGrid(worldX);
        const gz = this.worldToGrid(worldZ);
        if (!this.inBounds(gx, gz)) return (this.seaLevel + 1) * this.voxelSize;
        return (this.getHeight(gx, gz) + 1) * this.voxelSize;
    }

    getOcc(x, z) {
        const gx = Math.round(x), gz = Math.round(z);
        if (!this.inBounds(gx, gz)) return 'water';
        return this.occ[this.idx(gx, gz)];
    }

    setOcc(x, z, kind, ownerId = null) {
        const gx = Math.round(x), gz = Math.round(z);
        if (!this.inBounds(gx, gz)) return;
        const i = this.idx(gx, gz);
        this.occ[i] = kind;
        this.occOwner[i] = ownerId;
    }

    getOccupancy(x, z) { return this.getOcc(x, z); }
    setOccupancy(x, z, kind, ownerId = null) { return this.setOcc(x, z, kind, ownerId); }

    canPlaceRect(x0, z0, x1, z1, allowed = ['land']) {
        for (let z = z0; z <= z1; z++) {
            for (let x = x0; x <= x1; x++) {
                if (!this.inBounds(x, z)) return false;
                if (this.getHeight(x, z) <= this.seaLevel) return false;
                if (!allowed.includes(this.getOcc(x, z))) return false;
            }
        }
        return true;
    }

    reserveRect(x0, z0, x1, z1, kind, ownerId) {
        for (let z = z0; z <= z1; z++) {
            for (let x = x0; x <= x1; x++) {
                if (this.inBounds(x, z)) {
                    this.setOcc(x, z, kind, ownerId);
                }
            }
        }
        if (kind !== 'tree' && kind !== 'road') {
            this.structures.push({ type: 'rect', kind, id: ownerId, tag: ownerId, x0, z0, x1, z1 });
        }
    }

    generateIsland(seed = 2026) {
        this.voxels.clear();
        this.structures = [];
        this.trees = [];
        this.roadCells = [];

        const hash2 = (ix, iz) => {
            let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
            h = Math.imul(h ^ (h >>> 13), 1274126177);
            return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
        };
        const noise2 = (x, z) => {
            const xi = Math.floor(x), zi = Math.floor(z);
            const xf = x - xi, zf = z - zi;
            const u = xf * xf * (3 - 2 * xf);
            const v = zf * zf * (3 - 2 * zf);
            const a = hash2(xi, zi), b = hash2(xi + 1, zi);
            const c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
            return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
        };
        const fbm = (x, z) => {
            return noise2(x, z) * 0.52 + noise2(x * 2.03 + 17.3, z * 2.03 - 9.1) * 0.28 +
                noise2(x * 4.11 - 5.7, z * 4.11 + 13.4) * 0.14 + noise2(x * 8.17 + 3.1, z * 8.17 - 4.2) * 0.06;
        };

        for (let z = -this.half; z < this.size - this.half; z++) {
            for (let x = -this.half; x < this.size - this.half; x++) {
                // World-normalized coordinates (same island footprint as v8 1x grid)
                const wx = x * this.voxelSize;
                const wz = z * this.voxelSize;
                const dist = Math.hypot(wx, wz);
                const angle = Math.atan2(wz, wx);
                const coastWarp = Math.sin(angle * 3 + 0.6) * 1.9 + Math.cos(angle * 5 - 1.1) * 1.1;
                const normDist = dist / (26.5 + coastWarp);

                let h;
                if (normDist >= 1.0) {
                    const depth = Math.min(6, Math.floor((normDist - 1.0) * 14));
                    h = Math.max(2, this.seaLevel - 1 - depth);
                } else {
                    const falloff = Math.pow(Math.max(0, 1 - normDist * normDist), 0.72);
                    const n = fbm(wx * 0.075, wz * 0.075);
                    // Scenic mountain peak on the far north-northwest rim
                    const peakDist = Math.hypot(wx + 2.5, wz + 20.5);
                    const peak = Math.max(0, 1 - peakDist / 9.5);
                    const peakBoost = Math.pow(peak, 1.7) * 22;

                    const raw = this.seaLevel + 1 + falloff * (5.5 + n * 8.0) + peakBoost;
                    h = Math.max(this.seaLevel + 1, Math.min(this.maxHeight - 4, Math.round(raw)));
                }

                this.heights[this.idx(x, z)] = h;

                if (h <= this.seaLevel) {
                    this.setVoxel(x, h, z, 'sand', 'terrain');
                    const waterType = (this.seaLevel - h <= 2) ? 'shallow_water' : 'deep_water';
                    this.setVoxel(x, this.seaLevel, z, waterType, 'terrain');
                    this.setOcc(x, z, 'water', null);
                } else {
                    const minY = Math.max(this.seaLevel - 2, h - 3);
                    for (let y = minY; y <= h; y++) {
                        let type = 'dirt';
                        if (y === h) {
                            if (h <= this.seaLevel + 2) type = 'sand';
                            else if (h >= 29) type = 'snow';
                            else if (h >= 22) type = 'stone';
                            else type = 'grass';
                        } else if (y < h - 1) {
                            type = 'stone';
                        }
                        this.setVoxel(x, y, z, type, 'terrain');
                    }
                    this.setOcc(x, z, 'land', null);
                }
            }
        }
        this.dirty = true;
    }

    setVoxel(x, y, z, type, tag = 'terrain') {
        const gx = Math.round(x), gy = Math.round(y), gz = Math.round(z);
        if (!this.inBounds(gx, gz) || gy < 0 || gy > this.maxHeight + 24) return;
        const bt = typeof type === 'string' ? (BLOCK_TYPES[type] || BLOCK_TYPES.stone) : (type || BLOCK_TYPES.stone);
        const tone = ((((gx * 374761393 + gy * 668265263 + gz * 2147483647) ^ 0x5bf03635) & 255) / 255 - 0.5) * 0.10;
        this.voxels.set(this.key(gx, gy, gz), {
            x: gx, y: gy, z: gz,
            type: bt,
            typeName: typeof type === 'string' ? type : '',
            tag,
            tone
        });
        this.dirty = true;
    }

    placeVoxel(x, y, z, type, tag) {
        return this.setVoxel(x, y, z, type, tag);
    }

    removeVoxel(x, y, z) {
        this.voxels.delete(this.key(Math.round(x), Math.round(y), Math.round(z)));
        this.dirty = true;
    }

    clearTag(tagPrefix) {
        for (const [k, v] of [...this.voxels]) {
            if ((v.tag || '').startsWith(tagPrefix)) {
                this.voxels.delete(k);
                const { x, z } = v;
                if (this.inBounds(x, z)) {
                    const h = this.getHeight(x, z);
                    this.setOcc(x, z, h > this.seaLevel ? 'land' : 'water', null);
                }
            }
        }
        this.structures = this.structures.filter(s => !(s.tag || s.id || '').startsWith(tagPrefix));
        this.roadCells = tagPrefix === 'town_' ? [] : this.roadCells.filter(r => !(r.tag || '').startsWith(tagPrefix));
        this.trees = this.trees.filter(t => !(t.tag || t.id || '').startsWith(tagPrefix));
        this.dirty = true;
    }

    flattenArea(cx, cz, radius, targetY) {
        const rInner = Math.max(1, radius - 4);
        for (let z = Math.floor(cz - radius); z <= Math.ceil(cz + radius); z++) {
            for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
                if (!this.inBounds(x, z)) continue;
                const dist = Math.hypot(x - cx, z - cz);
                if (dist > radius) continue;
                const oldH = this.getHeight(x, z);
                const blend = dist <= rInner ? 1.0 : Math.max(0, 1 - (dist - rInner) / Math.max(1, radius - rInner));
                const newH = Math.round(oldH + (targetY - oldH) * blend);
                this.heights[this.idx(x, z)] = newH;

                // Remove stale terrain voxels above newH
                for (let y = newH + 1; y <= Math.max(oldH, targetY) + 2; y++) {
                    const cur = this.voxels.get(this.key(x, y, z));
                    if (cur && cur.tag === 'terrain') this.voxels.delete(this.key(x, y, z));
                }
                for (let y = Math.max(this.seaLevel - 2, newH - 2); y <= newH; y++) {
                    let type = 'dirt';
                    if (y === newH) type = newH <= this.seaLevel + 2 ? 'sand' : newH >= 29 ? 'snow' : newH >= 22 ? 'stone' : 'grass';
                    this.setVoxel(x, y, z, type, 'terrain');
                }
                if (newH <= this.seaLevel) {
                    this.setVoxel(x, this.seaLevel, z, 'shallow_water', 'terrain');
                }
                this.setOcc(x, z, newH > this.seaLevel ? 'land' : 'water', null);
            }
        }
        this.dirty = true;
    }

    // Terrain brushes only edit plain terrain: cells owned by buildings, plazas,
    // landmarks, solar arrays, roads or trees are protected, so painting can never
    // demolish a structure or change a structure footprint.
    isBrushEditable(x, z) {
        if (!this.inBounds(x, z)) return false;
        const occ = this.occ[this.idx(x, z)];
        return occ === 'land' || occ === 'water';
    }

    applyBrush(brush, worldX, worldZ, radiusWorld = 2.5) {
        const gx = this.worldToGrid(worldX);
        const gz = this.worldToGrid(worldZ);
        const radius = Math.max(2, Math.round(radiusWorld / this.voxelSize));
        const needTreePlacement = [];
        const voxelsBefore = this.voxels.size;
        let mutatedCells = 0;
        let removedTrees = 0;

        if (brush === 'raise' || brush === 'lower') {
            for (let z = gz - radius; z <= gz + radius; z++) {
                for (let x = gx - radius; x <= gx + radius; x++) {
                    if (!this.inBounds(x, z)) continue;
                    if (Math.hypot(x - gx, z - gz) > radius) continue;
                    if (!this.isBrushEditable(x, z)) continue;
                    const occ = this.occ[this.idx(x, z)];
                    const h = this.getHeight(x, z);
                    if (brush === 'raise') {
                        // Raising water lifts the sea bed into new land (shore reclamation).
                        const from = occ === 'water' ? Math.min(h, this.seaLevel) : h;
                        if (occ === 'water' && h > this.seaLevel) continue;
                        const target = Math.min(this.maxHeight - 2, Math.max(from, this.seaLevel) + 2);
                        if (target <= from && occ !== 'water') continue;
                        this.heights[this.idx(x, z)] = target;
                        this.removeVoxel(x, this.seaLevel, z);
                        for (let y = Math.max(this.seaLevel - 2, target - 3); y <= target; y++) {
                            let type = 'dirt';
                            if (y === target) type = target <= this.seaLevel + 2 ? 'sand' : target >= 29 ? 'snow' : target >= 22 ? 'stone' : 'grass';
                            else if (y < target - 1) type = 'stone';
                            this.setVoxel(x, y, z, type, 'terrain');
                        }
                        this.setOcc(x, z, 'land', null);
                        mutatedCells++;
                    } else {
                        if (occ !== 'land') continue;
                        const target = Math.max(this.seaLevel + 1, h - 2);
                        if (target >= h) continue;
                        this.heights[this.idx(x, z)] = target;
                        for (let y = target + 1; y <= h; y++) this.removeVoxel(x, y, z);
                        for (let y = Math.max(this.seaLevel, target - 2); y <= target; y++) {
                            let type = 'dirt';
                            if (y === target) type = target <= this.seaLevel + 2 ? 'sand' : target >= 29 ? 'snow' : target >= 22 ? 'stone' : 'grass';
                            this.setVoxel(x, y, z, type, 'terrain');
                        }
                        mutatedCells++;
                    }
                }
            }
        } else if (brush === 'water') {
            for (let z = gz - radius; z <= gz + radius; z++) {
                for (let x = gx - radius; x <= gx + radius; x++) {
                    if (!this.inBounds(x, z)) continue;
                    if (Math.hypot(x - gx, z - gz) > radius) continue;
                    if (this.occ[this.idx(x, z)] !== 'land') continue;
                    const oldH = this.getHeight(x, z);
                    for (let y = this.seaLevel - 1; y <= Math.max(oldH, this.seaLevel); y++) this.removeVoxel(x, y, z);
                    this.heights[this.idx(x, z)] = this.seaLevel - 2;
                    this.setVoxel(x, this.seaLevel - 2, z, 'sand', 'terrain');
                    this.setVoxel(x, this.seaLevel, z, 'shallow_water', 'terrain');
                    this.setOcc(x, z, 'water', null);
                    mutatedCells++;
                }
            }
        } else if (brush === 'forest') {
            for (let z = gz - radius; z <= gz + radius; z += 4) {
                for (let x = gx - radius; x <= gx + radius; x += 4) {
                    if (!this.inBounds(x, z)) continue;
                    if (Math.hypot(x - gx, z - gz) > radius) continue;
                    if (this.occ[this.idx(x, z)] === 'land') {
                        needTreePlacement.push({ x, z });
                    }
                }
            }
        } else if (brush === 'clear') {
            for (const t of [...this.trees]) {
                if (Math.hypot(t.cx - gx, t.cz - gz) <= radius) {
                    this.clearTag(t.id);
                    removedTrees++;
                }
            }
        }
        const changed = mutatedCells > 0 || removedTrees > 0;
        if (changed) this.dirty = true;
        return { brush, gx, gz, needTreePlacement, changed, mutatedCells, removedTrees, voxelsBefore, voxelsAfter: this.voxels.size };
    }

    setEmissiveBoost(mult) {
        this.emissiveBoost = mult;
        if (this.emissiveMesh && this.emissiveMesh.material) {
            this.emissiveMesh.material.color.setRGB(mult, mult, mult);
        }
    }

    rebuildMeshes() {
        if (this.opaqueMesh) { this.scene.remove(this.opaqueMesh); this.opaqueMesh.geometry.dispose(); this.opaqueMesh.material.dispose(); }
        if (this.emissiveMesh) { this.scene.remove(this.emissiveMesh); this.emissiveMesh.geometry.dispose(); this.emissiveMesh.material.dispose(); }
        if (this.waterMesh) { this.scene.remove(this.waterMesh); this.waterMesh.geometry.dispose(); this.waterMesh.material.dispose(); }

        const vs = this.voxelSize;
        const geo = new THREE.BoxGeometry(vs * 0.996, vs * 0.996, vs * 0.996);
        const norm = geo.attributes.normal;
        const vColors = [];
        for (let i = 0; i < norm.count; i++) {
            const ny = norm.getY(i), nx = norm.getX(i);
            const b = ny > 0.5 ? 1.05 : ny < -0.5 ? 0.68 : Math.abs(nx) > 0.5 ? 0.86 : 0.95;
            vColors.push(b, b, b);
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(vColors, 3));

        const opaqueData = [], emissiveData = [], waterData = [];
        const isOpaqueAt = (x, y, z) => {
            const nv = this.voxels.get(this.key(x, y, z));
            return Boolean(nv && nv.type && nv.type.category === 'opaque');
        };
        for (const v of this.voxels.values()) {
            if (!v || !v.type) continue;
            if (v.type.category === 'water') {
                if (v.y === this.seaLevel) waterData.push(v);
            } else if (v.type.category === 'emissive') {
                emissiveData.push(v);
            } else {
                if (
                    isOpaqueAt(v.x + 1, v.y, v.z) && isOpaqueAt(v.x - 1, v.y, v.z) &&
                    isOpaqueAt(v.x, v.y + 1, v.z) && isOpaqueAt(v.x, v.y - 1, v.z) &&
                    isOpaqueAt(v.x, v.y, v.z + 1) && isOpaqueAt(v.x, v.y, v.z - 1)
                ) continue;
                opaqueData.push(v);
            }
        }

        const opaqueMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.04 });
        const emissiveMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
        emissiveMat.color.setRGB(this.emissiveBoost, this.emissiveBoost, this.emissiveBoost);

        const waterMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.86,
            roughness: 0.36,
            metalness: 0.10
        });
        const uTime = this.waterUniforms.uTime;
        waterMat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = uTime;
            shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                #ifdef USE_INSTANCING
                  vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
                  transformed.y += sin(uTime * 1.9 + instPos.x * 0.45 + instPos.z * 0.38) * 0.045;
                #endif`
            );
        };

        const opaqueMesh = new THREE.InstancedMesh(geo, opaqueMat, Math.max(1, opaqueData.length));
        const emissiveMesh = new THREE.InstancedMesh(geo.clone(), emissiveMat, Math.max(1, emissiveData.length));
        const waterGeo = new THREE.BoxGeometry(vs * 1.002, vs * 0.72, vs * 1.002);
        const waterMesh = new THREE.InstancedMesh(waterGeo, waterMat, Math.max(1, waterData.length));

        const dummy = new THREE.Object3D();
        const col = new THREE.Color();

        for (let i = 0; i < opaqueData.length; i++) {
            const v = opaqueData[i];
            let ao = 1.0;
            if (isOpaqueAt(v.x + 1, v.y + 1, v.z)) ao -= 0.06;
            if (isOpaqueAt(v.x - 1, v.y + 1, v.z)) ao -= 0.06;
            if (isOpaqueAt(v.x, v.y + 1, v.z + 1)) ao -= 0.06;
            if (isOpaqueAt(v.x, v.y + 1, v.z - 1)) ao -= 0.06;
            if (isOpaqueAt(v.x, v.y + 1, v.z)) ao -= 0.09;
            ao = Math.max(0.74, ao);
            dummy.position.set((v.x + 0.5) * vs, (v.y + 0.5) * vs, (v.z + 0.5) * vs);
            dummy.updateMatrix();
            opaqueMesh.setMatrixAt(i, dummy.matrix);
            col.setHex(v.type.color).multiplyScalar((1 + (v.tone || 0)) * ao);
            opaqueMesh.setColorAt(i, col);
        }
        opaqueMesh.count = opaqueData.length;

        for (let i = 0; i < emissiveData.length; i++) {
            const v = emissiveData[i];
            dummy.position.set((v.x + 0.5) * vs, (v.y + 0.5) * vs, (v.z + 0.5) * vs);
            dummy.updateMatrix();
            emissiveMesh.setMatrixAt(i, dummy.matrix);
            const cHex = v.type.color;
            const mult = (cHex === 0x00e5ff || cHex === 0xff7711 || cHex === 0xc76bff || cHex === 0xffe066 || cHex === 0xffdf55) ? 1.35 : 1.15;
            col.setHex(cHex).multiplyScalar(mult);
            emissiveMesh.setColorAt(i, col);
        }
        emissiveMesh.count = emissiveData.length;

        for (let i = 0; i < waterData.length; i++) {
            const v = waterData[i];
            dummy.position.set((v.x + 0.5) * vs, (v.y + 0.36) * vs, (v.z + 0.5) * vs);
            dummy.updateMatrix();
            waterMesh.setMatrixAt(i, dummy.matrix);
            col.setHex(v.type.color);
            waterMesh.setColorAt(i, col);
        }
        waterMesh.count = waterData.length;

        opaqueMesh.instanceMatrix.needsUpdate = true;
        if (opaqueMesh.instanceColor) opaqueMesh.instanceColor.needsUpdate = true;
        emissiveMesh.instanceMatrix.needsUpdate = true;
        if (emissiveMesh.instanceColor) emissiveMesh.instanceColor.needsUpdate = true;
        waterMesh.instanceMatrix.needsUpdate = true;
        if (waterMesh.instanceColor) waterMesh.instanceColor.needsUpdate = true;

        opaqueMesh.castShadow = true;
        opaqueMesh.receiveShadow = true;
        waterMesh.receiveShadow = true;

        this.opaqueMesh = opaqueMesh;
        this.emissiveMesh = emissiveMesh;
        this.waterMesh = waterMesh;
        this.scene.add(opaqueMesh, emissiveMesh, waterMesh);
        this.dirty = false;
        this.lastBuildStats = {
            totalVoxels: this.voxels.size,
            visibleOpaque: opaqueData.length,
            visibleEmissive: emissiveData.length,
            visibleWater: waterData.length,
            drawCalls: 3
        };
        return this.lastBuildStats;
    }

    updateWater(elapsedSec, sunDir, dayFactor) {
        this.waterUniforms.uTime.value = elapsedSec;
        if (this.waterMesh && this.waterMesh.material) {
            const df = Math.max(0, Math.min(1, dayFactor ?? 0.5));
            // Keep water roughness high enough at dusk/night/golden hour to prevent harsh white glare spots
            this.waterMesh.material.roughness = 0.34 + (1 - df) * 0.22;
        }
    }

    getDensityStats() {
        return {
            voxelSize: this.voxelSize,
            gridSize: this.size,
            maxHeight: this.maxHeight,
            seaLevel: this.seaLevel,
            worldSpan: this.size * this.voxelSize,
            ...this.lastBuildStats
        };
    }

    auditVoxelOverlaps() {
        let treeStructureOverlaps = 0, structureStructureOverlaps = 0, treeTreeOverlaps = 0, waterClipOverlaps = 0, roadStructureOverlaps = 0;
        const structRects = this.structures.filter(s => s.type === 'rect');
        for (let i = 0; i < structRects.length; i++) {
            for (let j = i + 1; j < structRects.length; j++) {
                const a = structRects[i], b = structRects[j];
                if (a.x0 <= b.x1 && a.x1 >= b.x0 && a.z0 <= b.z1 && a.z1 >= b.z0) {
                    structureStructureOverlaps++;
                }
            }
        }
        for (let i = 0; i < this.trees.length; i++) {
            const t = this.trees[i];
            const tx = t.cx ?? t.x, tz = t.cz ?? t.z;
            for (const s of structRects) {
                if (tx >= s.x0 && tx <= s.x1 && tz >= s.z0 && tz <= s.z1) treeStructureOverlaps++;
            }
            for (let j = i + 1; j < this.trees.length; j++) {
                const other = this.trees[j];
                const ox = other.cx ?? other.x, oz = other.cz ?? other.z;
                if (Math.abs(tx - ox) <= 1 && Math.abs(tz - oz) <= 1) treeTreeOverlaps++;
            }
        }
        for (const r of this.roadCells) {
            if (r.y <= this.seaLevel) waterClipOverlaps++;
            for (const s of structRects) {
                if (r.x >= s.x0 && r.x <= s.x1 && r.z >= s.z0 && r.z <= s.z1) roadStructureOverlaps++;
            }
        }
        return {
            totalOverlaps: treeStructureOverlaps + structureStructureOverlaps + treeTreeOverlaps + waterClipOverlaps + roadStructureOverlaps,
            treeStructureOverlaps,
            structureStructureOverlaps,
            treeTreeOverlaps,
            waterClipOverlaps,
            roadStructureOverlaps,
            structureCount: structRects.length,
            treeCount: this.trees.length,
            roadCount: this.roadCells.length
        };
    }
}
