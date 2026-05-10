import React, { useEffect, useRef } from "react";
import { motion, useAnimation } from "framer-motion";
import * as THREE from "three";

export function WovenLightHero({ onExplore }) {
  const textControls = useAnimation();

  useEffect(() => {
    textControls.start((i) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.07 + 0.4,
        duration: 0.85,
        ease: [0.2, 0.65, 0.3, 0.9],
      },
    }));
  }, [textControls]);

  const title = "AI Memory Engine";

  return (
    <section className="relative flex min-h-[78vh] items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,#181818_0%,#0d0d0d_42%,#050505_100%)] px-4 pt-20">
      <WovenCanvas />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_0%,rgba(255,255,255,.09),transparent_34%),radial-gradient(circle_at_84%_10%,rgba(255,255,255,.05),transparent_32%),linear-gradient(180deg,rgba(5,5,5,.2),rgba(5,5,5,.78))]" />

      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center">
        <div className="mb-3 inline-flex items-center rounded-md border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-200">
          Search across documents, images & PDFs
        </div>

        <h1 className="text-balance text-5xl font-extrabold tracking-tight text-white md:text-7xl">
          {title.split(" ").map((word, i) => (
            <span key={i} className="inline-block">
              {word.split("").map((char, j) => (
                <motion.span key={j} custom={i * 10 + j} initial={{ opacity: 0, y: 30 }} animate={textControls} style={{ display: "inline-block" }}>
                  {char}
                </motion.span>
              ))}
              {i < title.split(" ").length - 1 ? <span>&nbsp;</span> : null}
            </span>
          ))}
        </h1>

        <motion.p
          custom={title.length + 2}
          initial={{ opacity: 0, y: 20 }}
          animate={textControls}
          className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-slate-200"
        >
          Search across documents, images & PDFs
        </motion.p>

        <motion.button
          custom={title.length + 3}
          initial={{ opacity: 0, y: 16 }}
          animate={textControls}
          onClick={onExplore}
          className="mt-8 rounded-lg border border-white/20 bg-white px-6 py-3 text-sm font-semibold text-black transition duration-200 hover:-translate-y-0.5 hover:bg-slate-200"
        >
          Start Searching
        </motion.button>
      </div>
    </section>
  );
}

function WovenCanvas() {
  const mountRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    const particleCount = 11000;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const base = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const velocity = new Float32Array(particleCount * 3);

    const knot = new THREE.TorusKnotGeometry(1.45, 0.45, 160, 22);
    for (let i = 0; i < particleCount; i++) {
      const idx = i % knot.attributes.position.count;
      const x = knot.attributes.position.getX(idx);
      const y = knot.attributes.position.getY(idx);
      const z = knot.attributes.position.getZ(idx);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;

      const tone = 0.65 + Math.random() * 0.25;
      colors[i * 3] = tone;
      colors[i * 3 + 1] = tone;
      colors[i * 3 + 2] = tone;
    }

    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 0.016,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.84,
      }),
    );

    scene.add(points);

    const mouse = new THREE.Vector2(0, 0);
    const clock = new THREE.Clock();

    function onMouseMove(event) {
      mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    }

    function onResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("resize", onResize);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const mx = mouse.x * 3;
      const my = mouse.y * 3;

      for (let i = 0; i < particleCount; i++) {
        const ix = i * 3;
        const iy = ix + 1;
        const iz = ix + 2;

        const px = positions[ix];
        const py = positions[iy];
        const pz = positions[iz];

        const dx = px - mx;
        const dy = py - my;
        const dz = pz;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        if (dist < 1.25 && dist > 0.0001) {
          const force = (1.25 - dist) * 0.01;
          velocity[ix] += (dx / dist) * force;
          velocity[iy] += (dy / dist) * force;
          velocity[iz] += (dz / dist) * force;
        }

        velocity[ix] += (base[ix] - px) * 0.0013;
        velocity[iy] += (base[iy] - py) * 0.0013;
        velocity[iz] += (base[iz] - pz) * 0.0013;

        velocity[ix] *= 0.955;
        velocity[iy] *= 0.955;
        velocity[iz] *= 0.955;

        positions[ix] += velocity[ix];
        positions[iy] += velocity[iy];
        positions[iz] += velocity[iz];
      }

      geometry.attributes.position.needsUpdate = true;
      points.rotation.y = t * 0.08;
      points.rotation.x = Math.sin(t * 0.15) * 0.05;
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      knot.dispose();
      geometry.dispose();
      points.material.dispose();
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0" />;
}
