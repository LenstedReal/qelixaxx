"use client";

import { useEffect, useRef, useState } from "react";

interface SplashWorldProps {
  onComplete: () => void;
  durationMs?: number;
}

function hasWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

export function SplashWorld({ onComplete, durationMs = 3200 }: SplashWorldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || !hasWebGLSupport()) {
      setUseFallback(true);
    }

    const start = performance.now();
    let timerId = 0;

    const tickProgress = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
      if (elapsed >= durationMs) {
        onComplete();
      } else {
        timerId = window.setTimeout(tickProgress, 60);
      }
    };

    timerId = window.setTimeout(tickProgress, 60);
    return () => window.clearTimeout(timerId);
  }, [durationMs, onComplete]);

  useEffect(() => {
    if (useFallback) return;
    const mount = containerRef.current;
    if (!mount) return;

    let cancelled = false;
    let rafId = 0;
    let cleanupFn: (() => void) | null = null;

    import("three")
      .then((THREE) => {
        if (cancelled || !mount) return;

        const width = mount.clientWidth || 240;
        const height = mount.clientHeight || 200;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
        camera.position.set(0, 0, 4.4);

        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "low-power",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        mount.innerHTML = "";
        mount.appendChild(renderer.domElement);

        // Earth axial tilt ~23.5 deg
        const globeGroup = new THREE.Group();
        globeGroup.rotation.z = THREE.MathUtils.degToRad(23.5);
        scene.add(globeGroup);

        const wireMat = new THREE.MeshStandardMaterial({
          color: 0x262c36,
          metalness: 0.35,
          roughness: 0.72,
          wireframe: true,
        });

        const coreMat = new THREE.MeshStandardMaterial({
          color: 0x13171f,
          metalness: 0.2,
          roughness: 0.85,
        });

        // Two separated hemispheres that smoothly assemble
        const leftHalf = new THREE.Group();
        const rightHalf = new THREE.Group();

        const leftGeo = new THREE.SphereGeometry(1.05, 24, 18, 0, Math.PI);
        const rightGeo = new THREE.SphereGeometry(1.05, 24, 18, Math.PI, Math.PI);

        leftHalf.add(new THREE.Mesh(leftGeo, coreMat));
        leftHalf.add(new THREE.Mesh(leftGeo, wireMat));
        rightHalf.add(new THREE.Mesh(rightGeo, coreMat));
        rightHalf.add(new THREE.Mesh(rightGeo, wireMat));

        leftHalf.position.x = -0.55;
        rightHalf.position.x = 0.55;

        globeGroup.add(leftHalf);
        globeGroup.add(rightHalf);

        // Thin red orbital arc (#D72638)
        const redArcGeo = new THREE.TorusGeometry(1.32, 0.016, 10, 72, Math.PI * 1.15);
        const redArcMat = new THREE.MeshBasicMaterial({ color: 0xd72638 });
        const redArc = new THREE.Mesh(redArcGeo, redArcMat);
        redArc.rotation.x = Math.PI * 0.42;
        redArc.rotation.y = Math.PI * 0.12;
        scene.add(redArc);

        // Subtle blue atmospheric rim (#2875B8)
        const blueRimGeo = new THREE.RingGeometry(1.12, 1.155, 64);
        const blueRimMat = new THREE.MeshBasicMaterial({
          color: 0x2875b8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
        });
        const blueRim = new THREE.Mesh(blueRimGeo, blueRimMat);
        scene.add(blueRim);

        // Controlled lighting (no heavy bloom/particles)
        const ambient = new THREE.AmbientLight(0xbfc5ce, 0.9);
        const keyLight = new THREE.DirectionalLight(0xe6eaf0, 1.4);
        keyLight.position.set(3, 2, 4);
        const rimLight = new THREE.DirectionalLight(0x2875b8, 0.8);
        rimLight.position.set(-3, -1, 2);
        scene.add(ambient, keyLight, rimLight);

        const animStart = performance.now();

        const animate = (now: number) => {
          if (cancelled) return;
          if (document.visibilityState === "hidden") {
            rafId = requestAnimationFrame(animate);
            return;
          }

          const elapsed = now - animStart;
          // Phase 1 (0 -> 1150ms): smooth cubic ease-out hemisphere merge
          const mergeT = Math.min(1, elapsed / 1150);
          const eased = 1 - Math.pow(1 - mergeT, 3);
          const offset = 0.55 * (1 - eased);
          leftHalf.position.x = -offset;
          rightHalf.position.x = offset;

          // Phase 2: steady physically consistent axial rotation
          globeGroup.rotation.y = elapsed * 0.00085;
          redArc.rotation.z = elapsed * 0.0004;

          renderer.render(scene, camera);
          rafId = requestAnimationFrame(animate);
        };

        rafId = requestAnimationFrame(animate);

        cleanupFn = () => {
          cancelAnimationFrame(rafId);
          leftGeo.dispose();
          rightGeo.dispose();
          wireMat.dispose();
          coreMat.dispose();
          redArcGeo.dispose();
          redArcMat.dispose();
          blueRimGeo.dispose();
          blueRimMat.dispose();
          renderer.dispose();
          if (mount.contains(renderer.domElement)) {
            mount.removeChild(renderer.domElement);
          }
        };
      })
      .catch(() => {
        if (!cancelled) setUseFallback(true);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      cleanupFn?.();
    };
  }, [useFallback]);

  const activeDot = progress < 34 ? 0 : progress < 68 ? 1 : 2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Qelixa Translate Pro açılış ekranı"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "#0B0A0E",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "var(--stage-max-width)",
          minHeight: "100dvh",
          padding:
            "calc(env(safe-area-inset-top, 0px) + 16px) 20px calc(env(safe-area-inset-bottom, 0px) + 24px)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          position: "relative",
        }}
      >
        {/* Top bar with Skip button */}
        <div style={{ width: "100%", display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={onComplete}
            className="qx-btn-secondary"
            style={{ minHeight: "38px", padding: "0 14px", fontSize: "0.82rem" }}
          >
            Atla
          </button>
        </div>

        {/* Isolated World Canvas Area — strictly separated from brand text/logo layer */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "18px",
            width: "100%",
          }}
        >
          <div
            ref={containerRef}
            aria-hidden="true"
            style={{
              width: "220px",
              height: "190px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              position: "relative",
            }}
          >
            {useFallback && (
              <svg
                width="176"
                height="176"
                viewBox="0 0 180 180"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <circle cx="90" cy="90" r="62" fill="#141820" stroke="#2875B8" strokeWidth="1.5" strokeOpacity="0.6" />
                <ellipse cx="90" cy="90" rx="28" ry="62" stroke="#BFC5CE" strokeWidth="1" strokeOpacity="0.35" />
                <line x1="28" y1="90" x2="152" y2="90" stroke="#BFC5CE" strokeWidth="1" strokeOpacity="0.35" />
                <path
                  d="M36 132 A74 74 0 0 1 112 20"
                  stroke="#D72638"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </div>

          {/* Fixed DOM Brand Layer — never overlapped by canvas or orbit */}
          <div
            style={{
              position: "relative",
              zIndex: 2,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "8px",
              textAlign: "center",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/qelixa-logo.webp"
                alt="Qelixa Translate Pro"
                width={54}
                height={54}
                style={{ objectFit: "contain", borderRadius: "12px" }}
              />
              <span className="qx-badge qx-badge-red">2027</span>
            </div>

            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "1.65rem",
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "#E6EAF0",
              }}
            >
              QELI<span style={{ color: "#D72638" }}>X</span>A
            </div>
            <div
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.78rem",
                letterSpacing: "0.26em",
                color: "#BFC5CE",
              }}
            >
              TRANSLATE <span style={{ color: "#D72638" }}>PRO</span>
            </div>
            <div
              style={{
                fontStyle: "italic",
                fontSize: "0.88rem",
                color: "#BFC5CE",
                marginTop: "2px",
              }}
            >
              by lenstedreal
            </div>
          </div>
        </div>

        {/* Progress Bar & 3 Dots */}
        <div
          style={{
            width: "100%",
            maxWidth: "230px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Yükleme ilerlemesi"
            style={{
              width: "100%",
              height: "5px",
              borderRadius: "999px",
              background: "#1A1F26",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progress}%`,
                height: "100%",
                background: "#D72638",
                transition: "width 80ms linear",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "8px" }} aria-hidden="true">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  background: dot === activeDot ? "#D72638" : "#3A414D",
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
