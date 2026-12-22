import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class TownsfolkManager {
    constructor(scene, world) {
        this.scene = scene;
        this.world = world;
        this.villagers = [];
        this.root = new THREE.Group();
        this.scene.add(this.root);

        // Finer 2x voxel-proportioned character parts (total height ~1.35 world units = ~2.7 voxels)
        this.geometries = {
            head: new THREE.BoxGeometry(0.36, 0.36, 0.36),
            torso: new THREE.BoxGeometry(0.40, 0.46, 0.22),
            arm: new THREE.BoxGeometry(0.14, 0.42, 0.14),
            leg: new THREE.BoxGeometry(0.15, 0.42, 0.15),
            eye: new THREE.BoxGeometry(0.06, 0.07, 0.03),
            hair: new THREE.BoxGeometry(0.40, 0.12, 0.40),
            pack: new THREE.BoxGeometry(0.28, 0.30, 0.12)
        };

        this.geometries.arm.translate(0, -0.21, 0);
        this.geometries.leg.translate(0, -0.21, 0);

        this.eras = [
            { name: 'Primitive', palette: { skin: 0xE8B48A, shirt: 0x9C6233, pants: 0x5D4037, hat: 0x6F4E37 } },
            { name: 'Village', palette: { skin: 0xF1C27D, shirt: 0xB85630, pants: 0x6E4726, hat: 0xD8A85B } },
            { name: 'Industrial', palette: { skin: 0xD4986A, shirt: 0x284B7A, pants: 0x3B2F2F, hat: 0x2F3640 } },
            { name: 'Modern', palette: { skin: 0xFFDBAC, shirt: 0x2563EB, pants: 0x334155, hat: 0x1E293B } },
            { name: 'Space Age', palette: { skin: 0xFFE6CC, shirt: 0xE2E8F0, pants: 0x0284C7, hat: 0x38BDF8 } },
            { name: 'Gaia', palette: { skin: 0xF5E1C8, shirt: 0x16A34A, pants: 0x713F12, hat: 0xEAB308 } }
        ];

        this.names = [
            { name: 'Maya', role: 'Elder' }, { name: 'Eli', role: 'Farmer' }, { name: 'Nora', role: 'Builder' },
            { name: 'Owen', role: 'Fisher' }, { name: 'Sora', role: 'Trader' }, { name: 'Leo', role: 'Guard' },
            { name: 'Kai', role: 'Miner' }, { name: 'Iris', role: 'Healer' }, { name: 'Milo', role: 'Blacksmith' },
            { name: 'Zara', role: 'Architect' }, { name: 'Jax', role: 'Cook' }, { name: 'Luna', role: 'Librarian' },
            { name: 'Koda', role: 'Hunter' }, { name: 'Vera', role: 'Messenger' }, { name: 'Rex', role: 'Mechanic' },
            { name: 'Nyx', role: 'Scholar' }, { name: 'Otis', role: 'Innkeeper' }, { name: 'Pia', role: 'Pilot' },
            { name: 'Rune', role: 'Engineer' }, { name: 'Sage', role: 'Guardian' }
        ];
    }

    syncForEra(era) {
        const eraData = this.eras[era] || this.eras[0];
        const count = [6, 10, 13, 16, 18, 20][era] || 10;
        const palette = eraData.palette;

        while (this.villagers.length < count) {
            const index = this.villagers.length;
            const data = this.names[index % this.names.length];
            const group = new THREE.Group();

            const head = new THREE.Mesh(this.geometries.head, new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.8 }));
            head.position.y = 1.06;
            head.castShadow = true;
            head.userData.villagerIndex = index;

            const leftEye = new THREE.Mesh(this.geometries.eye, new THREE.MeshBasicMaterial({ color: 0x111827 }));
            leftEye.position.set(-0.08, 1.08, 0.185);
            const rightEye = new THREE.Mesh(this.geometries.eye, new THREE.MeshBasicMaterial({ color: 0x111827 }));
            rightEye.position.set(0.08, 1.08, 0.185);

            const torso = new THREE.Mesh(this.geometries.torso, new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.85 }));
            torso.position.y = 0.65;
            torso.castShadow = true;
            torso.userData.villagerIndex = index;

            const leftArm = new THREE.Mesh(this.geometries.arm, new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.85 }));
            leftArm.position.set(-0.27, 0.84, 0);
            leftArm.castShadow = true;
            leftArm.userData.villagerIndex = index;

            const rightArm = new THREE.Mesh(this.geometries.arm, new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.85 }));
            rightArm.position.set(0.27, 0.84, 0);
            rightArm.castShadow = true;
            rightArm.userData.villagerIndex = index;

            const leftLeg = new THREE.Mesh(this.geometries.leg, new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.9 }));
            leftLeg.position.set(-0.10, 0.42, 0);
            leftLeg.castShadow = true;
            leftLeg.userData.villagerIndex = index;

            const rightLeg = new THREE.Mesh(this.geometries.leg, new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.9 }));
            rightLeg.position.set(0.10, 0.42, 0);
            rightLeg.castShadow = true;
            rightLeg.userData.villagerIndex = index;

            const hair = new THREE.Mesh(this.geometries.hair, new THREE.MeshStandardMaterial({ color: palette.hat, roughness: 0.8 }));
            hair.position.y = 1.27;
            hair.castShadow = true;
            hair.userData.villagerIndex = index;

            group.add(head, leftEye, rightEye, torso, leftArm, rightArm, leftLeg, rightLeg, hair);
            this.root.add(group);

            this.villagers.push({
                group, head, torso, leftArm, rightArm, leftLeg, rightLeg, hair,
                name: data.name, role: data.role, era, index,
                waypoints: [], waypointIndex: 0, waitTimer: 0, celebrating: 0,
                speed: 1.45 + (index % 4) * 0.18,
                walkPhase: index * 1.1,
                velocity: new THREE.Vector3()
            });
        }

        if (this.villagers.length > count) {
            for (let i = count; i < this.villagers.length; i++) {
                this.root.remove(this.villagers[i].group);
            }
            this.villagers.length = count;
        }

        this._fallbackCells = null;
        this.villagers.forEach((v, i) => {
            v.era = era;
            v.waypoints = [];
            v.waypointIndex = 0;
            v.waitTimer = 0;
            v.head.material.color.setHex(palette.skin);
            v.torso.material.color.setHex(palette.shirt);
            v.leftArm.material.color.setHex(palette.shirt);
            v.rightArm.material.color.setHex(palette.shirt);
            v.leftLeg.material.color.setHex(palette.pants);
            v.rightLeg.material.color.setHex(palette.pants);
            v.hair.material.color.setHex(palette.hat);
            v.name = this.names[i % this.names.length].name;
            v.role = this.names[i % this.names.length].role;
            this.placeVillager(v, i);
        });
    }

    getWalkCells() {
        const roads = this.world.roadCells || [];
        if (roads.length >= 6) return roads;
        if (this._fallbackCells && this._fallbackEra === this.villagers[0]?.era) return this._fallbackCells;
        const cells = [];
        const w = this.world;
        for (let z = -22; z <= 22; z += 2) {
            for (let x = -22; x <= 22; x += 2) {
                if (!w.inBounds(x, z)) continue;
                const h = w.getHeight(x, z);
                if (h <= w.seaLevel) continue;
                const occ = w.getOcc(x, z);
                if (occ !== 'land' && occ !== 'road') continue;
                let blocked = false;
                for (let dy = 1; dy <= 5; dy++) {
                    if (w.voxels.has(w.key(x, h + dy, z))) { blocked = true; break; }
                }
                if (!blocked) cells.push({ x, y: h, z });
            }
        }
        this._fallbackCells = cells;
        this._fallbackEra = this.villagers[0]?.era;
        return cells;
    }

    cellToWorldPos(cell) {
        const wx = this.world.gridToWorld(cell.x);
        const wz = this.world.gridToWorld(cell.z);
        const wy = this.world.getSurfaceY(wx, wz);
        return new THREE.Vector3(wx, wy, wz);
    }

    placeVillager(v, idx = 0) {
        const cells = this.getWalkCells();
        if (!cells.length) {
            const wy = this.world.getSurfaceY(0, 0);
            v.group.position.set(0, wy, 0);
            return;
        }
        // Spread villagers evenly along open avenues so villager 0 starts in a scenic, open street intersection
        const pickIdx = (idx * Math.max(1, Math.floor(cells.length / Math.max(1, this.villagers.length)))) % cells.length;
        const cell = cells[pickIdx];
        v.group.position.copy(this.cellToWorldPos(cell));
        this.assignWaypoints(v, cells);
    }

    assignWaypoints(v, cells) {
        if (!cells || !cells.length) return;
        v.waypoints = [];
        for (let k = 0; k < 4; k++) {
            const c = cells[Math.floor(Math.random() * cells.length)];
            v.waypoints.push(this.cellToWorldPos(c));
        }
        v.waypointIndex = 0;
    }

    celebrate() { this.celebrateAll(); }
    celebrateAll() {
        for (const v of this.villagers) v.celebrating = 1.6;
    }

    update(dt, elapsedSec) {
        const cells = this.getWalkCells();
        for (const v of this.villagers) {
            if (v.celebrating > 0) {
                v.celebrating = Math.max(0, v.celebrating - dt);
                const bounce = Math.abs(Math.sin(elapsedSec * 9 + v.index)) * 0.32;
                const baseY = this.world.getSurfaceY(v.group.position.x, v.group.position.z);
                v.group.position.y = baseY + bounce;
                v.leftArm.rotation.x = -2.6;
                v.rightArm.rotation.x = -2.6;
                continue;
            }

            if (v.waitTimer > 0) {
                v.waitTimer -= dt;
                v.leftArm.rotation.x *= 0.85;
                v.rightArm.rotation.x *= 0.85;
                v.leftLeg.rotation.x *= 0.85;
                v.rightLeg.rotation.x *= 0.85;
                continue;
            }

            if (!v.waypoints.length) this.assignWaypoints(v, cells);
            const target = v.waypoints[v.waypointIndex];
            if (!target) continue;

            const dx = target.x - v.group.position.x;
            const dz = target.z - v.group.position.z;
            const dist = Math.hypot(dx, dz);

            if (dist < 0.25) {
                v.waypointIndex = (v.waypointIndex + 1) % v.waypoints.length;
                v.waitTimer = 0.6 + Math.random() * 1.4;
            } else {
                const step = Math.min(dist, v.speed * dt);
                const nx = v.group.position.x + (dx / dist) * step;
                const nz = v.group.position.z + (dz / dist) * step;
                const gx = this.world.worldToGrid(nx);
                const gz = this.world.worldToGrid(nz);
                const occ = this.world.getOcc(gx, gz);
                if (occ === 'land' || occ === 'road') {
                    v.group.position.x = nx;
                    v.group.position.z = nz;
                    v.group.position.y = this.world.getSurfaceY(nx, nz);
                } else {
                    v.waypointIndex = (v.waypointIndex + 1) % v.waypoints.length;
                }
                v.group.rotation.y = Math.atan2(dx, dz);
                v.walkPhase += dt * 7.5;
                const swing = Math.sin(v.walkPhase) * 0.55;
                v.leftLeg.rotation.x = swing;
                v.rightLeg.rotation.x = -swing;
                v.leftArm.rotation.x = -swing * 0.8;
                v.rightArm.rotation.x = swing * 0.8;
            }
        }
    }

    getCount() { return this.villagers.length; }

    getVillager(index) {
        const v = this.villagers[index];
        if (!v) return null;
        return {
            index: v.index,
            name: v.name,
            role: v.role,
            era: v.era,
            position: v.group.position.clone(),
            rotationY: v.group.rotation.y
        };
    }

    pickVillager(raycaster) {
        const hits = raycaster.intersectObjects(this.root.children, true);
        for (const h of hits) {
            if (h.object && h.object.userData && typeof h.object.userData.villagerIndex === 'number') {
                return h.object.userData.villagerIndex;
            }
        }
        return -1;
    }
}

export class SmoothCameraController {
    constructor(camera, domElement, townsfolk) {
        this.camera = camera;
        this.domElement = domElement;
        this.townsfolk = townsfolk;
        this.mode = 'overview';
        this.followedIndex = -1;
        this.transition = null;
        this.followOffset = new THREE.Vector3(3.8, 2.8, 4.2);
        this._losCheckTimer = 0;

        this.defaultPos = new THREE.Vector3(32, 26, 36);
        this.defaultTarget = new THREE.Vector3(0, 6.2, 0);

        this.controls = new OrbitControls(camera, domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.minDistance = 2.2;
        this.controls.maxDistance = 95;
        this.controls.maxPolarAngle = Math.PI * 0.485;

        camera.position.copy(this.defaultPos);
        this.controls.target.copy(this.defaultTarget);
        this.controls.update();

        this._raycaster = new THREE.Raycaster();
    }

    _getBlockingMeshes() {
        const w = this.townsfolk.world;
        const list = [];
        if (w.opaqueMesh) list.push(w.opaqueMesh);
        if (w.emissiveMesh) list.push(w.emissiveMesh);
        return list;
    }

    _solidAt(p) {
        const w = this.townsfolk.world;
        const gx = w.worldToGrid(p.x);
        const gy = w.worldToGrid(p.y);
        const gz = w.worldToGrid(p.z);
        const vx = w.voxels.get(w.key(gx, gy, gz));
        if (vx && vx.type && vx.type.category !== 'water') return true;
        if (p.y < w.getSurfaceY(p.x, p.z) + 0.35) return true;
        return false;
    }

    _clearSpot(p) {
        if (this._solidAt(p)) return false;
        const r = 0.85;
        const offsets = [
            [r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r * 0.6, 0], [0, 0, r], [0, 0, -r],
            [r * 0.7, r * 0.5, r * 0.7], [-r * 0.7, r * 0.5, r * 0.7],
            [r * 0.7, r * 0.5, -r * 0.7], [-r * 0.7, r * 0.5, -r * 0.7],
            [r * 0.7, -r * 0.4, r * 0.7], [-r * 0.7, -r * 0.4, -r * 0.7]
        ];
        const tmp = new THREE.Vector3();
        for (const [ox, oy, oz] of offsets) {
            tmp.set(p.x + ox, p.y + oy, p.z + oz);
            if (this._solidAt(tmp)) return false;
        }
        return true;
    }

    _losClear(from, target) {
        const meshes = this._getBlockingMeshes();
        // 1. Fine voxel-step march along segment from -> target (catches every opaque & emissive voxel)
        const seg = target.clone().sub(from);
        const segLen = seg.length();
        const steps = Math.max(8, Math.ceil(segLen / 0.25));
        const probe = new THREE.Vector3();
        const w = this.townsfolk.world;
        for (let i = 0; i < steps - 1; i++) {
            const t = i / steps;
            probe.copy(from).addScaledVector(seg, t);
            const vx = w.voxels.get(w.key(w.worldToGrid(probe.x), w.worldToGrid(probe.y), w.worldToGrid(probe.z)));
            if (vx && vx.type && vx.type.category !== 'water') return false;
        }

        // 2. Multi-ray Three.js raycast against BOTH opaqueMesh AND emissiveMesh
        if (meshes.length > 0) {
            const aims = [
                target,
                target.clone().add(new THREE.Vector3(0, 0.35, 0)),
                target.clone().add(new THREE.Vector3(0, -0.35, 0)),
                target.clone().add(new THREE.Vector3(0.22, 0.05, 0)),
                target.clone().add(new THREE.Vector3(-0.22, 0.05, 0))
            ];
            for (const aim of aims) {
                const dir = aim.clone().sub(from);
                const len = dir.length();
                if (len < 0.2) continue;
                this._raycaster.set(from, dir.normalize());
                this._raycaster.near = 0.05;
                this._raycaster.far = Math.max(0.1, len - 0.38);
                const hits = this._raycaster.intersectObjects(meshes, false);
                if (hits.length > 0) return false;
            }
        }
        return true;
    }

    computeFollowView(v) {
        const target = new THREE.Vector3(v.position.x, v.position.y + 0.78, v.position.z);
        const isPortrait = this.camera.aspect < 0.85;
        const scaleDist = isPortrait ? 1.22 : 1.0;

        // Prefer looking toward the character's front-quarter so we see face + town backdrop
        const baseAngle = (v.rotationY || 0) + 0.65;

        const radii = [4.8, 5.8, 6.8, 4.0, 8.2].map(r => r * scaleDist);
        const heights = [2.4, 3.2, 4.2, 1.9, 5.4];

        // Pass 1: close, intimate street-level follow with guaranteed unobstructed LOS
        for (const r of radii) {
            for (const h of heights) {
                for (let k = 0; k < 24; k++) {
                    const step = Math.ceil(k / 2) * (k % 2 ? -1 : 1);
                    const a = baseAngle + step * (Math.PI / 12);
                    const pos = new THREE.Vector3(target.x + Math.cos(a) * r, v.position.y + h, target.z + Math.sin(a) * r);
                    if (this._clearSpot(pos) && this._losClear(pos, target)) {
                        return { target, pos, clear: true };
                    }
                }
            }
        }

        // Pass 2: elevated ring over rooftops with clear LOS
        for (const h of [6.5, 8.0, 10.0, 12.5]) {
            for (const r of [4.5, 6.0, 7.5]) {
                for (let k = 0; k < 24; k++) {
                    const step = Math.ceil(k / 2) * (k % 2 ? -1 : 1);
                    const a = baseAngle + step * (Math.PI / 12);
                    const pos = new THREE.Vector3(target.x + Math.cos(a) * r * scaleDist, v.position.y + h, target.z + Math.sin(a) * r * scaleDist);
                    if (this._clearSpot(pos) && this._losClear(pos, target)) {
                        return { target, pos, clear: true };
                    }
                }
            }
        }

        // Pass 3: high unobstructed overhead fallback
        const fallback = new THREE.Vector3(target.x + 2.5, v.position.y + 15.0, target.z + 2.5);
        return { target, pos: fallback, clear: this._losClear(fallback, target) };
    }

    followCharacter(index = 0, instant = false) {
        const maxIdx = Math.max(0, this.townsfolk.getCount() - 1);
        this.followedIndex = THREE.MathUtils.clamp(index, 0, maxIdx);
        this.mode = 'follow';

        const v = this.townsfolk.getVillager(this.followedIndex);
        if (!v) return;
        const view = this.computeFollowView(v);
        this.followOffset = view.pos.clone().sub(view.target);

        {
            const prevDamp = this.controls.enableDamping;
            this.controls.enableDamping = false;
            this.camera.position.copy(view.pos);
            this.controls.target.copy(view.target);
            this.camera.lookAt(view.target);
            this.controls.update();
            this.controls.enableDamping = prevDamp;
            this.transition = null;
        }
    }

    nextCharacter() {
        const count = this.townsfolk.getCount();
        this.followCharacter((this.followedIndex + 1) % Math.max(1, count));
    }

    resetCamera(instant = false) {
        this.mode = 'overview';
        this.followedIndex = -1;
        const isPortrait = this.camera.aspect < 0.85;
        const pos = isPortrait ? new THREE.Vector3(44, 36, 48) : this.defaultPos.clone();
        const tgt = this.defaultTarget.clone();

        if (instant) {
            const prevDamp = this.controls.enableDamping;
            this.controls.enableDamping = false;
            this.camera.position.copy(pos);
            this.controls.target.copy(tgt);
            this.controls.update();
            this.controls.enableDamping = prevDamp;
            this.transition = null;
        } else {
            this.transition = {
                startPos: this.camera.position.clone(),
                endPos: pos,
                startTarget: this.controls.target.clone(),
                endTarget: tgt,
                t: 0
            };
        }
    }

    update(dt) {
        if (this.transition) {
            this.transition.t += dt * 1.6;
            const t = Math.min(1, this.transition.t);
            const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
            this.camera.position.lerpVectors(this.transition.startPos, this.transition.endPos, ease);
            this.controls.target.lerpVectors(this.transition.startTarget, this.transition.endTarget, ease);
            if (t >= 1) {
                this.transition = null;
                // Re-verify on arrival: the villager may have walked during the flight.
                if (this.mode === 'follow' && this.followedIndex >= 0) {
                    const v = this.townsfolk.getVillager(this.followedIndex);
                    if (v) {
                        const tgt = new THREE.Vector3(v.position.x, v.position.y + 0.78, v.position.z);
                        if (!this._clearSpot(this.camera.position) || !this._losClear(this.camera.position, tgt)) {
                            const fresh = this.computeFollowView(v);
                            this.camera.position.copy(fresh.pos);
                            this.controls.target.copy(fresh.target);
                        }
                    }
                }
            }
        }

        if (!this.transition && this.mode === 'follow' && this.followedIndex >= 0) {
            const v = this.townsfolk.getVillager(this.followedIndex);
            if (v) {
                const desiredTarget = new THREE.Vector3(v.position.x, v.position.y + 0.78, v.position.z);
                const delta = desiredTarget.clone().sub(this.controls.target);
                this.camera.position.add(delta);
                this.controls.target.copy(desiredTarget);

                // Periodically re-verify LOS as the character walks through town
                this._losCheckTimer += dt;
                if (this._losCheckTimer >= 0.25) {
                    this._losCheckTimer = 0;
                    if (!this._clearSpot(this.camera.position) || !this._losClear(this.camera.position, desiredTarget)) {
                        const fresh = this.computeFollowView(v);
                        // Snap straight to the verified clear spot: a partial lerp can land
                        // inside or behind an occluder, which left losClear false for seconds.
                        this.camera.position.copy(fresh.pos);
                        this.followOffset = fresh.pos.clone().sub(fresh.target);
                        this.camera.lookAt(desiredTarget);
                    }
                }
            }
        }

        this.controls.update();
    }

    getState() {
        const v = this.followedIndex >= 0 ? this.townsfolk.getVillager(this.followedIndex) : null;
        const losClear = v ? this._losClear(this.camera.position, new THREE.Vector3(v.position.x, v.position.y + 0.78, v.position.z)) : true;
        return {
            mode: this.mode,
            followedIndex: this.followedIndex,
            followedVillager: v,
            losClear,
            position: { x: +this.camera.position.x.toFixed(2), y: +this.camera.position.y.toFixed(2), z: +this.camera.position.z.toFixed(2) },
            distance: +this.camera.position.distanceTo(this.controls.target).toFixed(2)
        };
    }
}

export { SmoothCameraController as VoxelCameraController };
