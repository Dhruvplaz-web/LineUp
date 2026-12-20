import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface HeroSceneProps {
  lineDown: boolean;
}

interface BearingInstance {
  pivot: THREE.Group;
  spinner: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseTiltX: number;
  baseTiltY: number;
  spinSpeed: number;
  bobSpeed: number;
  bobAmp: number;
  wobbleSpeed: number;
  phase: number;
  isHero: boolean;
}

const GREEN_COLOR = new THREE.Color(0x2ce89a);
const RED_COLOR = new THREE.Color(0xef4444);

export default function HeroScene({ lineDown }: HeroSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineDownRef = useRef(lineDown);
  const shudderRef = useRef(0);
  const renderOnceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (lineDownRef.current !== lineDown) {
      lineDownRef.current = lineDown;
      shudderRef.current = 1;
      renderOnceRef.current?.();
    }
  }, [lineDown]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch {
      return;
    }

    const initialWidth = Math.max(container.clientWidth, 1);
    const initialHeight = Math.max(container.clientHeight, 1);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(initialWidth, initialHeight);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x050807, 12, 32);

    const camera = new THREE.PerspectiveCamera(
      45,
      initialWidth / initialHeight,
      0.1,
      100
    );
    camera.position.set(0, 0, 14);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambientLight);

    const warmDirLight = new THREE.DirectionalLight(0xfff0d4, 1.35);
    warmDirLight.position.set(8, 10, 10);
    scene.add(warmDirLight);

    const accentPointLight = new THREE.PointLight(
      lineDownRef.current ? 0xef4444 : 0x2ce89a,
      4.5,
      36
    );
    accentPointLight.position.set(-8, -3, 4);
    scene.add(accentPointLight);

    // Shared geometries & materials
    const outerGeo = new THREE.TorusGeometry(1.7, 0.3, 16, 44);
    const innerGeo = new THREE.TorusGeometry(0.95, 0.22, 14, 34);
    const ballGeo = new THREE.SphereGeometry(0.27, 16, 16);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x8b929c,
      metalness: 0.85,
      roughness: 0.32,
    });

    const ballMat = new THREE.MeshStandardMaterial({
      color: lineDownRef.current ? 0xef4444 : 0x2ce89a,
      emissive: lineDownRef.current ? 0xef4444 : 0x2ce89a,
      emissiveIntensity: 0.35,
      metalness: 0.25,
      roughness: 0.35,
    });

    const bearingCount = initialWidth < 700 ? 8 : 16;
    const bearings: BearingInstance[] = [];
    const initialAspect = initialWidth / initialHeight;

    for (let i = 0; i < bearingCount; i += 1) {
      const isHero = i === 0;
      const pivot = new THREE.Group();
      const spinner = new THREE.Group();

      const outerMesh = new THREE.Mesh(outerGeo, steelMat);
      const innerMesh = new THREE.Mesh(innerGeo, steelMat);
      spinner.add(outerMesh, innerMesh);

      const ballCount = 9;
      const ballOrbitRadius = 1.33;
      for (let b = 0; b < ballCount; b += 1) {
        const angle = (b / ballCount) * Math.PI * 2;
        const ball = new THREE.Mesh(ballGeo, ballMat);
        ball.position.set(
          Math.cos(angle) * ballOrbitRadius,
          Math.sin(angle) * ballOrbitRadius,
          0
        );
        spinner.add(ball);
      }

      pivot.add(spinner);

      let baseX: number;
      let baseY: number;
      let baseZ: number;
      let scale: number;

      if (isHero) {
        scale = 1.7;
        if (initialAspect > 1.3) {
          baseX = -10.5;
          baseY = -4;
        } else {
          baseX = 3;
          baseY = 4;
        }
        baseZ = -2;
      } else {
        scale = 0.45 + Math.random() * 0.85;
        let x = (Math.random() * 2 - 1) * 15;
        if (Math.abs(x) < 4) {
          const sign = x < 0 ? -1 : 1;
          x = sign * (4 + Math.random() * 4);
        }
        baseX = x;
        baseY = (Math.random() * 2 - 1) * 7.5;
        baseZ = -2 - Math.random() * 14;
      }

      const baseTiltX = (Math.random() * 2 - 1) * 0.7;
      const baseTiltY = (Math.random() * 2 - 1) * 0.7;
      const direction = Math.random() < 0.5 ? -1 : 1;
      const spinSpeed = direction * (0.25 + Math.random() * 0.65);

      pivot.position.set(baseX, baseY, baseZ);
      pivot.scale.setScalar(scale);
      pivot.rotation.set(baseTiltX, baseTiltY, 0);

      scene.add(pivot);

      bearings.push({
        pivot,
        spinner,
        baseX,
        baseY,
        baseZ,
        baseTiltX,
        baseTiltY,
        spinSpeed,
        bobSpeed: 0.4 + Math.random() * 0.6,
        bobAmp: 0.12 + Math.random() * 0.2,
        wobbleSpeed: 0.35 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        isHero,
      });
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const width = Math.max(entry.contentRect.width, 1);
      const height = Math.max(entry.contentRect.height, 1);
      const aspect = width / height;

      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);

      const hero = bearings[0];
      if (hero && hero.isHero) {
        if (aspect > 1.3) {
          hero.baseX = -10.5;
          hero.baseY = -4;
        } else {
          hero.baseX = 3;
          hero.baseY = 4;
        }
        if (reducedMotion) {
          hero.pivot.position.set(hero.baseX, hero.baseY, hero.baseZ);
        }
      }

      if (reducedMotion) {
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    if (reducedMotion) {
      const renderStatic = () => {
        const targetColor = lineDownRef.current ? RED_COLOR : GREEN_COLOR;
        ballMat.color.copy(targetColor);
        ballMat.emissive.copy(targetColor);
        accentPointLight.color.copy(targetColor);
        renderer.render(scene, camera);
      };
      renderOnceRef.current = renderStatic;
      renderStatic();

      return () => {
        renderOnceRef.current = null;
        resizeObserver.disconnect();
        outerGeo.dispose();
        innerGeo.dispose();
        ballGeo.dispose();
        steelMat.dispose();
        ballMat.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    }

    // Animated path
    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      pointerX = (e.clientX / w) * 2 - 1;
      pointerY = -((e.clientY / h) * 2 - 1);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let speedFactor = lineDownRef.current ? 0.08 : 1;
    const currentColor = new THREE.Color(lineDownRef.current ? 0xef4444 : 0x2ce89a);

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      elapsed += dt;

      const isLineDown = lineDownRef.current;
      const targetSpeed = isLineDown ? 0.08 : 1;
      const lerpAlpha = 1 - Math.exp(-5 * dt);
      speedFactor += (targetSpeed - speedFactor) * lerpAlpha;

      const targetColor = isLineDown ? RED_COLOR : GREEN_COLOR;
      currentColor.lerp(targetColor, lerpAlpha);
      ballMat.color.copy(currentColor);
      ballMat.emissive.copy(currentColor);
      accentPointLight.color.copy(currentColor);

      if (shudderRef.current > 0.001) {
        shudderRef.current *= Math.exp(-9 * dt);
      } else {
        shudderRef.current = 0;
      }
      const shudderOffsetY =
        shudderRef.current > 0 ? Math.sin(elapsed * 58) * 0.24 * shudderRef.current : 0;

      // Smooth camera parallax
      const targetCamX = pointerX * 0.9;
      const targetCamY = pointerY * 0.55;
      const camAlpha = 1 - Math.exp(-3.5 * dt);
      camera.position.x += (targetCamX - camera.position.x) * camAlpha;
      camera.position.y += (targetCamY - camera.position.y) * camAlpha;
      camera.lookAt(0, 0, -4);

      for (let i = 0; i < bearings.length; i += 1) {
        const b = bearings[i];
        b.spinner.rotation.z += b.spinSpeed * speedFactor * dt;

        const bob = Math.sin(elapsed * b.bobSpeed + b.phase) * b.bobAmp * speedFactor;
        const wobbleX = Math.sin(elapsed * b.wobbleSpeed + b.phase) * 0.08 * speedFactor;
        const wobbleY = Math.cos(elapsed * b.wobbleSpeed * 0.8 + b.phase) * 0.08 * speedFactor;

        b.pivot.position.set(b.baseX, b.baseY + bob + shudderOffsetY, b.baseZ);
        b.pivot.rotation.set(b.baseTiltX + wobbleX, b.baseTiltY + wobbleY, 0);
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      resizeObserver.disconnect();
      outerGeo.dispose();
      innerGeo.dispose();
      ballGeo.dispose();
      steelMat.dispose();
      ballMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={containerRef} className="absolute inset-0" />;
}
