import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';

export const TIME_PRESETS = {
    dawn: 6.2,
    noon: 12.5,
    golden: 17.6,
    dusk: 19.2,
    night: 22.4
};

export class LightingAndFX {
    constructor(renderer, scene, camera) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.autoCycle = false;
        this.timeOfDay = 12.5;
        this.emitters = [];
        this.activeLights = 0;
        this.clouds = [];
        this.cloudData = [];
        this.particleData = [];
        this.pointLights = [];
        this.lastPhase = 'Noon';
        this.lastDayFactor = 1.0;
        this.lastGoldenFactor = 0.0;
        this.lastNightFactor = 0.0;
        this.lastSunDir = new THREE.Vector3(0.4, 0.85, 0.3).normalize();
        this.lastEmissiveBoost = 1.0;

        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.02;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const pmrem = new THREE.PMREMGenerator(renderer);
        const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = env;
        scene.environmentIntensity = 0.38;

        scene.background = new THREE.Color(0x060b1a);

        this.sky = new Sky();
        this.sky.scale.setScalar(4500);
        this.sky.material.uniforms['turbidity'].value = 4.0;
        this.sky.material.uniforms['rayleigh'].value = 1.6;
        this.sky.material.uniforms['mieCoefficient'].value = 0.0025;
        this.sky.material.uniforms['mieDirectionalG'].value = 0.72;
        scene.add(this.sky);

        // Crisp star dome visible at dusk & night
        this.starGeometry = new THREE.BufferGeometry();
        const starCount = 900;
        const starPos = new Float32Array(starCount * 3);
        const starColors = new Float32Array(starCount * 3);
        const tmpCol = new THREE.Color();
        for (let i = 0; i < starCount; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(0.12 + Math.random() * 0.88);
            const r = 190;
            starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            starPos[i * 3 + 1] = r * Math.cos(phi);
            starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
            const tint = i % 5 === 0 ? 0xc8dcff : i % 7 === 0 ? 0xffe4b8 : 0xffffff;
            tmpCol.setHex(tint);
            starColors[i * 3] = tmpCol.r;
            starColors[i * 3 + 1] = tmpCol.g;
            starColors[i * 3 + 2] = tmpCol.b;
        }
        this.starGeometry.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        this.starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
        this.starMaterial = new THREE.PointsMaterial({
            size: 1.15,
            vertexColors: true,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            toneMapped: false
        });
        this.stars = new THREE.Points(this.starGeometry, this.starMaterial);
        scene.add(this.stars);

        // Finer 2x voxel clouds
        const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.95, metalness: 0.0 });
        this.cloudMat = cloudMat;
        const cloudBlockGeo = new THREE.BoxGeometry(0.65, 0.52, 0.65);
        const cDummy = new THREE.Object3D();
        for (let i = 0; i < 10; i++) {
            const w = 5 + (i % 3) * 2, d = 3 + (i % 2) * 2;
            const cloud = new THREE.InstancedMesh(cloudBlockGeo, cloudMat, w * d + 4);
            let ci = 0;
            for (let x = 0; x < w; x++) {
                for (let z = 0; z < d; z++) {
                    cDummy.position.set((x - w / 2) * 0.65, 0, (z - d / 2) * 0.65);
                    cDummy.updateMatrix();
                    cloud.setMatrixAt(ci++, cDummy.matrix);
                }
            }
            for (let k = 0; k < 4; k++) {
                cDummy.position.set((k - 1.5) * 0.65, 0.45, ((k % 2) - 0.5) * 0.55);
                cDummy.updateMatrix();
                cloud.setMatrixAt(ci++, cDummy.matrix);
            }
            cloud.count = ci;
            cloud.instanceMatrix.needsUpdate = true;
            cloud.castShadow = false;
            const pos = new THREE.Vector3(-48 + i * 11, 29 + (i % 3) * 2.2, -32 + ((i * 19) % 64));
            cloud.position.copy(pos);
            this.cloudData.push({ mesh: cloud, speed: 0.4 + (i % 4) * 0.16, pos });
            this.clouds.push(cloud);
            scene.add(cloud);
        }

        this.sunLight = new THREE.DirectionalLight(0xfff6e5, 2.2);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = 2048;
        this.sunLight.shadow.mapSize.height = 2048;
        this.sunLight.shadow.bias = -0.0004;
        this.sunLight.shadow.normalBias = 0.025;
        this.sunLight.shadow.camera.near = 1;
        this.sunLight.shadow.camera.far = 200;
        scene.add(this.sunLight);
        scene.add(this.sunLight.target);

        this.moonLight = new THREE.DirectionalLight(0x6b8fd4, 0.25);
        scene.add(this.moonLight);

        this.hemiLight = new THREE.HemisphereLight(0xbde0ff, 0x4c5a46, 0.65);
        scene.add(this.hemiLight);

        scene.fog = new THREE.FogExp2(0x9fd0ff, 0.0022);

        // 10 warm local point lights for lanterns, campfires, beacons & plazas
        for (let i = 0; i < 10; i++) {
            const light = new THREE.PointLight(0xffb84d, 0, 14, 1.6);
            scene.add(light);
            this.pointLights.push(light);
        }

        this.composer = new EffectComposer(renderer);
        this.composer.addPass(new RenderPass(scene, camera));
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.16, 0.55, 0.85);
        this.composer.addPass(this.bloomPass);
        this.composer.addPass(new OutputPass());

        const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
        const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
        this.microMesh = new THREE.InstancedMesh(pGeo, pMat, 220);
        this.microMesh.frustumCulled = false;
        scene.add(this.microMesh);

        for (let i = 0; i < 220; i++) {
            this.particleData.push({
                active: false,
                life: 0,
                maxLife: 1,
                vel: new THREE.Vector3(),
                pos: new THREE.Vector3(),
                size: 1,
                color: new THREE.Color(0xffaa33)
            });
        }
    }

    setTimeOfDay(hours) {
        this.timeOfDay = ((hours % 24) + 24) % 24;
        const h = this.timeOfDay;

        // Smooth sun arc: sunrise ~05:45, noon ~12:30, sunset ~19:00
        const dayAngle = ((h - 5.75) / 13.25) * Math.PI;
        const elevSin = Math.sin(dayAngle);
        const elevRad = Math.asin(THREE.MathUtils.clamp(elevSin, -1, 1)) * 0.85;
        // Azimuth keeps sun illuminating the island from warm side-right without blasting glare into the left foreground
        const azimRad = ((h - 6) / 24) * Math.PI * 2 + 1.55;
        const sunDir = new THREE.Vector3(
            Math.cos(elevRad) * Math.cos(azimRad),
            Math.sin(elevRad),
            Math.cos(elevRad) * Math.sin(azimRad)
        ).normalize();
        const sunPos = sunDir.clone().multiplyScalar(450);

        const dayFactor = THREE.MathUtils.smoothstep(elevSin, -0.08, 0.25);
        const nightFactor = 1 - dayFactor;

        // Warm golden-hour bell curves centered on Dawn (~6.3) and Golden Hour (17.6 = 17:36)
        const eveningGolden = Math.exp(-Math.pow((h - 17.6) / 1.15, 2));
        const morningGolden = Math.exp(-Math.pow((h - 6.3) / 1.0, 2));
        const goldenFactor = THREE.MathUtils.clamp(Math.max(eveningGolden, morningGolden), 0, 1);

        const isNight = h >= 20.0 || h < 5.2;
        const isDawn = h >= 5.2 && h < 7.8;
        const isDusk = h >= 18.6 && h < 20.0;
        const isGolden = h >= 16.4 && h < 18.6;
        const phase = isNight ? 'Night' : isDawn ? 'Dawn' : isDusk ? 'Dusk' : isGolden ? 'Golden' : (h < 11 ? 'Morning' : 'Noon');

        // Use clean gradient-tinted sky background (no harsh white HDR Sky blowout into bloom)
        this.sky.visible = false;
        const bgCol = new THREE.Color(0x060b1c); // Deep starry night indigo
        if (dayFactor > 0.02) {
            const noonSky = new THREE.Color(0x7cc4f8);
            const goldenSky = new THREE.Color(0xe59a63);
            const duskSky = new THREE.Color(0x2d244d);
            const daySky = noonSky.clone().lerp(goldenSky, goldenFactor * 0.92);
            if (isDusk) daySky.lerp(duskSky, 0.72);
            bgCol.lerp(daySky, dayFactor);
        }
        this.scene.background.copy(bgCol);

        // Directional sun: warm amber-gold at 17:36, crisp sunlight at noon
        this.sunLight.position.copy(sunDir).multiplyScalar(78);
        this.sunLight.intensity = dayFactor * (2.15 - goldenFactor * 0.25);
        const sunCol = new THREE.Color(0xfff7ea).lerp(new THREE.Color(0xff8f3a), goldenFactor * 0.90);
        this.sunLight.color.copy(sunCol);

        // Cool soft moonlight at night
        this.moonLight.position.set(-sunDir.x * 65, Math.max(28, Math.abs(sunDir.y) * 65), -sunDir.z * 65);
        this.moonLight.intensity = nightFactor * 0.45;
        this.moonLight.color.setHex(0x6d92d8);

        // Hemisphere & environment fill
        this.hemiLight.intensity = 0.20 + dayFactor * 0.46 - goldenFactor * 0.06;
        this.hemiLight.color.setHex(isNight ? 0x1b2b52 : isGolden || isDawn ? 0xffb978 : isDusk ? 0x6b5b95 : 0xbde0ff);
        this.hemiLight.groundColor.setHex(isNight ? 0x0b1020 : isGolden ? 0x5c3e26 : 0x4c5a46);
        this.scene.environmentIntensity = 0.10 + dayFactor * 0.28;

        // Cloud tinting
        if (this.cloudMat) {
            const cCol = new THREE.Color(0xf4f7fb);
            if (goldenFactor > 0.1) cCol.lerp(new THREE.Color(0xffae6b), goldenFactor * 0.80);
            if (nightFactor > 0.2) cCol.lerp(new THREE.Color(0x1b2742), nightFactor * 0.88);
            this.cloudMat.color.copy(cCol);
        }

        // Subtle atmospheric fog matched to sky background (never washes out foreground)
        const fogCol = bgCol.clone();
        this.scene.fog.color.copy(fogCol);
        this.scene.fog.density = isNight ? 0.0028 : isGolden ? 0.0018 : 0.0014;

        // Stars
        this.starMaterial.opacity = THREE.MathUtils.clamp((nightFactor - 0.12) * 1.25, 0, 0.96);

        // Bloom ramps cleanly: Noon ~0.16, Golden Hour (17:36) ~0.38, Night ~0.58 (crisp individual glows, no blowout)
        this.bloomPass.strength = +(0.16 + goldenFactor * 0.24 + nightFactor * 0.42).toFixed(3);
        this.bloomPass.threshold = +(0.95 - goldenFactor * 0.05 - nightFactor * 0.13).toFixed(3);
        this.bloomPass.radius = +(0.35 + goldenFactor * 0.10 + nightFactor * 0.12).toFixed(3);

        // Balanced exposure across all times of day
        this.renderer.toneMappingExposure = +(0.88 + dayFactor * 0.10 - goldenFactor * 0.04).toFixed(3);

        // Emissive boost: subtle at noon, warm at golden hour, bright & crisp at night (1.72x avoids white merge)
        const emissiveBoost = +(0.95 + goldenFactor * 0.35 + nightFactor * 0.78).toFixed(2);
        this.lastEmissiveBoost = emissiveBoost;

        // Point lights scale warmly at golden hour & night
        this.pointLights.forEach((l, idx) => {
            if (idx < this.activeLights) {
                const baseI = l.userData.baseIntensity || 2.0;
                l.intensity = baseI * (0.10 + goldenFactor * 0.75 + nightFactor * 2.2);
            } else {
                l.intensity = 0;
            }
        });

        this.lastPhase = phase;
        this.lastDayFactor = dayFactor;
        this.lastGoldenFactor = goldenFactor;
        this.lastNightFactor = nightFactor;
        this.lastSunDir = sunDir;
        return {
            timeOfDay: this.timeOfDay,
            phase,
            dayFactor,
            goldenFactor,
            nightFactor,
            bloomStrength: this.bloomPass.strength,
            bloomThreshold: this.bloomPass.threshold,
            exposure: this.renderer.toneMappingExposure,
            emissiveBoost,
            sunDir
        };
    }

    setAutoCycle(enabled) {
        this.autoCycle = enabled;
    }

    setEmitters(emitters, lightPositions, era, voxelSize = 0.5) {
        this.emitters = (emitters || []).map(e => ({
            ...e,
            wx: (e.x + 0.5) * voxelSize,
            wy: (e.y + 0.5) * voxelSize,
            wz: (e.z + 0.5) * voxelSize
        }));
        const lights = lightPositions || [];
        this.activeLights = Math.min(lights.length, this.pointLights.length);
        for (let i = 0; i < this.pointLights.length; i++) {
            const l = this.pointLights[i];
            if (i < this.activeLights) {
                const lp = lights[i];
                l.position.set((lp.x + 0.5) * voxelSize, (lp.y + 0.8) * voxelSize, (lp.z + 0.5) * voxelSize);
                l.color.setHex(lp.color || 0xffb84d);
                l.distance = lp.distance || 14;
                l.userData.baseIntensity = lp.intensity || 2.0;
            } else {
                l.intensity = 0;
            }
        }
        this.setTimeOfDay(this.timeOfDay);
    }

    updateShadowFocus(targetVec3, cameraDistance) {
        const light = this.sunLight;
        const span = cameraDistance < 24 ? 22 : 42;
        light.shadow.camera.left = -span;
        light.shadow.camera.right = span;
        light.shadow.camera.top = span;
        light.shadow.camera.bottom = -span;
        light.target.position.set(targetVec3.x, targetVec3.y, targetVec3.z);
        light.position.copy(targetVec3).addScaledVector(this.lastSunDir, 75);
        light.shadow.camera.updateProjectionMatrix();
    }

    resize(width, height) {
        this.composer.setSize(width, height);
        this.bloomPass.setSize(width, height);
    }

    update(dt, elapsedSec, era, targetVec3, cameraDistance) {
        if (this.autoCycle) {
            this.setTimeOfDay(this.timeOfDay + dt * 0.35);
        }

        for (let i = 0; i < this.cloudData.length; i++) {
            const c = this.cloudData[i];
            c.pos.x += c.speed * dt;
            if (c.pos.x > 55) c.pos.x = -55;
            this.clouds[i].position.copy(c.pos);
        }

        // Spawn ambient fire/smoke/crystal particles from emitters
        if (this.emitters.length > 0 && Math.random() < Math.min(0.85, dt * 18)) {
            const slot = this.particleData.find(p => !p.active);
            if (slot) {
                const em = this.emitters[Math.floor(Math.random() * this.emitters.length)];
                slot.active = true;
                slot.life = 0;
                slot.maxLife = em.kind === 'smoke' ? 2.4 : 1.1;
                slot.pos.set(em.wx + (Math.random() - 0.5) * 0.3, em.wy, em.wz + (Math.random() - 0.5) * 0.3);
                slot.vel.set((Math.random() - 0.5) * 0.35, em.kind === 'smoke' ? 1.4 : 1.0, (Math.random() - 0.5) * 0.35);
                slot.color.setHex(em.kind === 'smoke' ? 0x9aa3ad : em.kind === 'gaia' ? 0x9c6bff : 0xffaa33);
            }
        }

        const dummy = new THREE.Object3D();
        for (let i = 0; i < this.particleData.length; i++) {
            const p = this.particleData[i];
            if (!p.active) {
                dummy.position.set(0, -100, 0);
                dummy.scale.setScalar(0.0001);
                dummy.updateMatrix();
                this.microMesh.setMatrixAt(i, dummy.matrix);
                continue;
            }
            p.life += dt;
            if (p.life >= p.maxLife) {
                p.active = false;
                dummy.position.set(0, -100, 0);
                dummy.scale.setScalar(0.0001);
                dummy.updateMatrix();
                this.microMesh.setMatrixAt(i, dummy.matrix);
                continue;
            }
            p.pos.addScaledVector(p.vel, dt);
            const s = Math.sin((p.life / p.maxLife) * Math.PI) * 0.9 + 0.15;
            dummy.position.copy(p.pos);
            dummy.scale.setScalar(s);
            dummy.rotation.set(elapsedSec * 1.5, elapsedSec * 2.0, 0);
            dummy.updateMatrix();
            this.microMesh.setMatrixAt(i, dummy.matrix);
            this.microMesh.setColorAt(i, p.color);
        }
        this.microMesh.instanceMatrix.needsUpdate = true;
        if (this.microMesh.instanceColor) this.microMesh.instanceColor.needsUpdate = true;

        // Subtle warm flicker on active point lights WITHOUT clobbering night/golden scaling
        const lightMult = 0.12 + this.lastGoldenFactor * 0.85 + this.lastNightFactor * 2.4;
        for (let i = 0; i < this.activeLights; i++) {
            const l = this.pointLights[i];
            const baseI = l.userData.baseIntensity || 2.0;
            l.intensity = Math.max(0, baseI * lightMult * (0.94 + Math.sin(elapsedSec * (3.2 + i * 0.7)) * 0.06));
        }

        if (targetVec3) this.updateShadowFocus(targetVec3, cameraDistance);
    }

    render() {
        this.composer.render();
    }

    getLightingInfo() {
        return {
            timeOfDay: this.timeOfDay,
            phase: this.lastPhase,
            dayFactor: +this.lastDayFactor.toFixed(3),
            goldenFactor: +this.lastGoldenFactor.toFixed(3),
            nightFactor: +this.lastNightFactor.toFixed(3),
            sunDir: this.lastSunDir,
            bloomStrength: this.bloomPass.strength,
            bloomThreshold: this.bloomPass.threshold,
            exposure: this.renderer.toneMappingExposure,
            emissiveBoost: this.lastEmissiveBoost,
            autoCycle: this.autoCycle,
            activeLights: this.activeLights,
            particleCount: this.particleData.filter(p => p.active).length
        };
    }
}
