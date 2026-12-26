import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  useGLTF,
} from '@react-three/drei';
import { Box, Eye, Layers, RotateCcw, RotateCw, Tag } from 'lucide-react';
import * as THREE from 'three';
import MatrixRain from './MatrixRain';

const HELMET_MODEL_URL = '/models/helmet.glb';
const DEFAULT_CAMERA_POS = [0.65, 0.36, 3.15];

const COLORS = {
  holoCyan: new THREE.Color('#5eead4'),
  ready: new THREE.Color('#2dd4bf'),
  standbyAmber: new THREE.Color('#f59e0b'),
  standbySlate: new THREE.Color('#5eead4'),
  alcohol: new THREE.Color('#f97316'),
  accident: new THREE.Color('#ef4444'),
  touchOn: new THREE.Color('#5eead4'),
  touchOff: new THREE.Color('#334155'),
};

class ModelErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Compact 3D floating tag attached to hardware sensors when Labels are enabled.
 */
function SensorLabel({ position, title, active, alert = false }) {
  return (
    <Html position={position} center zIndexRange={[10, 0]}>
      <div
        className={`pointer-events-none flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono-tech text-[9px] leading-none font-medium tracking-wider backdrop-blur-sm transition-colors ${
          alert
            ? 'border-red-400/60 bg-red-950/80 text-red-200'
            : active
              ? 'border-teal-300/60 bg-[#091113]/80 text-teal-200'
              : 'border-white/15 bg-[#0c1013]/75 text-slate-300'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            alert ? 'bg-red-400' : active ? 'bg-teal-300' : 'bg-slate-500'
          }`}
        />
        {title}
      </div>
    </Html>
  );
}

/**
 * Rising translucent vapor/warning particles emitted from the chin MQ-3 sensor
 * whenever alcohol vapor is detected.
 */
function AlcoholVaporParticles({ active }) {
  const count = 28;
  const groupRef = useRef();
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        phase: (i / count) * Math.PI * 2,
        speed: 0.55 + (i % 5) * 0.14,
        radius: 0.08 + (i % 4) * 0.06,
        offsetX: ((i % 7) - 3) * 0.065,
        offsetZ: ((i % 3) - 1) * 0.06,
        baseScale: 0.032 + (i % 4) * 0.013,
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((mesh, idx) => {
      const p = particles[idx];
      if (!active) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const life = ((t * p.speed + p.phase) % 1.6) / 1.6;
      mesh.position.set(
        p.offsetX + Math.sin(t * 2.5 + p.phase) * p.radius,
        -0.46 + life * 1.45,
        1.08 + p.offsetZ + Math.cos(t * 2.1 + p.phase) * 0.07
      );
      const scale = p.baseScale * (0.6 + life * 1.8);
      mesh.scale.setScalar(scale);
      mesh.material.opacity = Math.sin(life * Math.PI) * 0.65;
    });
  });

  return (
    <group ref={groupRef}>
      {particles.map((_, idx) => (
        <mesh key={idx} visible={false}>
          <sphereGeometry args={[1, 12, 12]} />
          <meshBasicMaterial
            color="#fb923c"
            transparent
            opacity={0.5}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Expanding 3D shockwave rings radiating outward during an accident event.
 */
function ShockwaveRings({ active }) {
  const ringRefs = useRef([]);
  const ringCount = 3;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < ringCount; i++) {
      const mesh = ringRefs.current[i];
      if (!mesh) continue;
      if (!active) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const cycle = (t * 1.45 + i / ringCount) % 1;
      const scale = 1.05 + cycle * 2.4;
      mesh.scale.set(scale, scale, 1);
      mesh.material.opacity = (1 - cycle) * 0.85;
    }
  });

  return (
    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.25, 0]}>
      {Array.from({ length: ringCount }).map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            ringRefs.current[idx] = el;
          }}
          visible={false}
        >
          <ringGeometry args={[0.92, 1.02, 64]} />
          <meshBasicMaterial
            color="#ef4444"
            side={THREE.DoubleSide}
            transparent
            opacity={0.8}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Rising mint-cyan holographic crown particles (hacker aesthetic).
 */
function HoloCrownEffects({ accidentDetected, alcoholDetected }) {
  const pointsRef = useRef();
  const particleCount = 160;

  const { positions, seeds } = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    const seedArr = [];
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2 + (i % 7) * 0.31;
      const radius = 0.25 + ((i * 37) % 100) / 145;
      const y = 0.35 + ((i * 53) % 100) / 110;
      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(angle) * radius;
      seedArr.push({ angle, radius, speed: 0.25 + (i % 5) * 0.08, phase: i * 0.17 });
    }
    return { positions: pos, seeds: seedArr };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const targetColor = accidentDetected
      ? COLORS.accident
      : alcoholDetected
        ? COLORS.alcohol
        : COLORS.holoCyan;

    if (pointsRef.current) {
      const attr = pointsRef.current.geometry.attributes.position;
      for (let i = 0; i < particleCount; i++) {
        const s = seeds[i];
        const cycle = (t * s.speed + s.phase) % 1;
        attr.setXYZ(
          i,
          Math.cos(s.angle + t * 0.18) * (s.radius + cycle * 0.16),
          0.32 + cycle * 1.15,
          Math.sin(s.angle + t * 0.18) * (s.radius + cycle * 0.16)
        );
      }
      attr.needsUpdate = true;
      pointsRef.current.material.color.lerp(targetColor, 0.12);
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particleCount}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        color="#5eead4"
        size={0.025}
        transparent
        opacity={0.55}
        depthWrite={false}
      />
    </points>
  );
}

/**
 * Internal Capacitive Touch Sensor PCB (Touch 1 / Touch 2) mounted inside cheek liner.
 */
function InternalTouchSensor({ position, rotation, active, label, showLabels }) {
  const ledMatRef = useRef();
  const padMatRef = useRef();
  const haloMatRef = useRef();
  const lightRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const pulse = active ? 2.2 + Math.sin(t * 5) * 0.6 : 0.15;
    if (ledMatRef.current) {
      ledMatRef.current.color.lerp(active ? COLORS.touchOn : COLORS.touchOff, 0.18);
      ledMatRef.current.emissive.lerp(active ? COLORS.touchOn : COLORS.touchOff, 0.18);
      ledMatRef.current.emissiveIntensity = pulse;
    }
    if (padMatRef.current) {
      padMatRef.current.emissive.lerp(active ? COLORS.touchOn : COLORS.touchOff, 0.18);
      padMatRef.current.emissiveIntensity = active ? 1.15 + Math.sin(t * 5) * 0.35 : 0.08;
    }
    if (haloMatRef.current) {
      haloMatRef.current.color.lerp(active ? COLORS.touchOn : COLORS.touchOff, 0.18);
      haloMatRef.current.opacity = active ? 0.68 + Math.sin(t * 5) * 0.22 : 0.1;
    }
    if (lightRef.current) {
      lightRef.current.intensity = THREE.MathUtils.lerp(
        lightRef.current.intensity,
        active ? 1.15 : 0.0,
        0.15
      );
    }
  });

  return (
    <group position={position} rotation={rotation}>
      {/* TTP223 PCB board */}
      <mesh>
        <boxGeometry args={[0.16, 0.16, 0.018]} />
        <meshStandardMaterial color="#0f3d3e" metalness={0.4} roughness={0.45} />
      </mesh>
      {/* Capacitive copper/gold touch pad */}
      <mesh position={[0, 0.01, 0.011]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.052, 0.052, 0.005, 24]} />
        <meshStandardMaterial
          ref={padMatRef}
          color="#eab308"
          emissive="#5eead4"
          emissiveIntensity={0.2}
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>
      {/* Glowing sensor ring around pad */}
      <mesh position={[0, 0.01, 0.015]}>
        <ringGeometry args={[0.058, 0.074, 28]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color="#334155"
          transparent
          opacity={0.1}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* SMD LED */}
      <mesh position={[0.045, -0.045, 0.014]}>
        <sphereGeometry args={[0.015, 12, 12]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#334155"
          emissive="#334155"
          emissiveIntensity={0.2}
        />
      </mesh>
      {/* 3-pin header */}
      <mesh position={[0, -0.072, 0.012]}>
        <boxGeometry args={[0.06, 0.016, 0.018]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* Local glow light when touched */}
      <pointLight ref={lightRef} position={[0, 0, 0.09]} distance={0.75} intensity={0} color="#5eead4" />
      {showLabels && (
        <SensorLabel
          position={[0, 0.12, 0.04]}
          title={active ? `${label} ON` : label}
          active={active}
        />
      )}
    </group>
  );
}

/**
 * ESP32 DevKit Module mounted on the BACK of the helmet.
 */
function ESP32BackModule({
  position,
  isLive,
  helmetWorn,
  accidentDetected,
  alcoholDetected,
  showLabels,
}) {
  const ledMatRef = useRef();
  const txLedMatRef = useRef();
  const lightRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const target = accidentDetected
      ? COLORS.accident
      : alcoholDetected
        ? COLORS.alcohol
        : isLive || helmetWorn
          ? COLORS.ready
          : COLORS.standbyAmber;
    const intensity = accidentDetected
      ? 2.4 + Math.sin(t * 18) * 1.4
      : isLive
        ? 1.6 + Math.sin(t * 4) * 0.45
        : 0.45;

    if (ledMatRef.current) {
      ledMatRef.current.color.lerp(target, 0.15);
      ledMatRef.current.emissive.lerp(target, 0.15);
      ledMatRef.current.emissiveIntensity = intensity;
    }
    if (txLedMatRef.current) {
      // Soft 2Hz TX heartbeat pulse while polling 10.166.78.140/data
      const txPulse = isLive ? 0.5 + 0.5 * Math.sin(t * 12.5) : 0.05;
      txLedMatRef.current.emissiveIntensity = 0.2 + txPulse * 1.8;
      txLedMatRef.current.color.lerp(isLive ? COLORS.holoCyan : COLORS.touchOff, 0.2);
      txLedMatRef.current.emissive.lerp(isLive ? COLORS.holoCyan : COLORS.touchOff, 0.2);
    }
    if (lightRef.current) {
      lightRef.current.color.lerp(target, 0.12);
      lightRef.current.intensity = accidentDetected ? 1.4 : isLive ? 0.75 : 0.15;
    }
  });

  return (
    <group position={position} rotation={[0.14, Math.PI, 0]}>
      {/* Main ESP32 black matte PCB */}
      <mesh>
        <boxGeometry args={[0.38, 0.23, 0.024]} />
        <meshStandardMaterial color="#0f172a" metalness={0.45} roughness={0.4} />
      </mesh>
      {/* Silver ESP-WROOM-32 RF shield */}
      <mesh position={[0.04, 0, 0.02]}>
        <boxGeometry args={[0.16, 0.14, 0.022]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} />
      </mesh>
      {/* PCB WiFi meander antenna end */}
      <mesh position={[0.145, 0, 0.015]}>
        <boxGeometry args={[0.05, 0.14, 0.008]} />
        <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.3} />
      </mesh>
      {/* USB-C / Micro-USB connector */}
      <mesh position={[-0.165, 0, 0.018]}>
        <boxGeometry args={[0.055, 0.075, 0.024]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* Dual GPIO gold pin header rails */}
      <mesh position={[0, 0.098, 0.016]}>
        <boxGeometry args={[0.32, 0.02, 0.016]} />
        <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0, -0.098, 0.016]}>
        <boxGeometry args={[0.32, 0.02, 0.016]} />
        <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* Power / Status Telemetry LED */}
      <mesh position={[-0.09, 0.045, 0.018]}>
        <sphereGeometry args={[0.016, 12, 12]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#2dd4bf"
          emissive="#2dd4bf"
          emissiveIntensity={1.4}
        />
      </mesh>
      {/* Live WiFi TX Data LED */}
      <mesh position={[-0.09, -0.045, 0.018]}>
        <sphereGeometry args={[0.013, 12, 12]} />
        <meshStandardMaterial
          ref={txLedMatRef}
          color="#5eead4"
          emissive="#5eead4"
          emissiveIntensity={0.8}
        />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0, 0.14]} distance={0.9} intensity={0.6} color="#2dd4bf" />
      {showLabels && (
        <SensorLabel
          position={[0, 0.17, 0.05]}
          title={isLive ? 'ESP32 LIVE' : 'ESP32'}
          active={isLive || helmetWorn}
          alert={accidentDetected}
        />
      )}
    </group>
  );
}

/**
 * MQ-3 Alcohol Gas Sensor Module mounted at the front chin intake.
 */
function MQ3SensorModule({
  position,
  isLive,
  alcoholRaw,
  alcoholThreshold,
  alcoholDetected,
  helmetWorn,
  accidentDetected,
  showLabels,
}) {
  const ledMatRef = useRef();
  const heaterMatRef = useRef();
  const haloMatRef = useRef();
  const lightRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const ratio = Math.min(1, Math.max(0, (Number(alcoholRaw) || 0) / Math.max(100, Number(alcoholThreshold) || 2000)));
    const target = accidentDetected
      ? COLORS.accident
      : alcoholDetected
        ? COLORS.alcohol
        : isLive || helmetWorn
          ? COLORS.ready
          : COLORS.standbySlate;
    const pulse = alcoholDetected
      ? 2.2 + Math.sin(t * 9) * 1.0
      : isLive
        ? 1.15 + Math.sin(t * 3) * 0.25
        : 0.35;

    if (ledMatRef.current) {
      ledMatRef.current.color.lerp(target, 0.15);
      ledMatRef.current.emissive.lerp(target, 0.15);
      ledMatRef.current.emissiveIntensity = pulse;
    }
    if (heaterMatRef.current) {
      const heaterTarget = alcoholDetected
        ? COLORS.alcohol
        : ratio > 0.65
          ? COLORS.standbyAmber
          : COLORS.holoCyan;
      heaterMatRef.current.emissive.lerp(heaterTarget, 0.15);
      heaterMatRef.current.emissiveIntensity = alcoholDetected
        ? 1.8 + Math.sin(t * 8) * 0.6
        : 0.35 + ratio * 0.85;
    }
    if (haloMatRef.current) {
      haloMatRef.current.color.lerp(target, 0.15);
      haloMatRef.current.opacity = alcoholDetected ? 0.65 + Math.sin(t * 9) * 0.25 : isLive ? 0.32 : 0.1;
    }
    if (lightRef.current) {
      lightRef.current.color.lerp(target, 0.15);
      lightRef.current.intensity = alcoholDetected ? 1.35 : isLive ? 0.45 : 0.1;
    }
  });

  return (
    <group position={position} rotation={[0.25, 0, 0]}>
      {/* Teal PCB carrier */}
      <mesh>
        <boxGeometry args={[0.17, 0.15, 0.02]} />
        <meshStandardMaterial color="#0f4c5c" metalness={0.45} roughness={0.4} />
      </mesh>
      {/* Stainless-steel MQ-3 cylindrical sensing cap */}
      <mesh position={[0, 0.012, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.056, 0.06, 0.065, 24]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.92} roughness={0.28} />
      </mesh>
      {/* Perforated mesh top ring */}
      <mesh position={[0, 0.012, 0.074]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.048, 0.048, 0.006, 20]} />
        <meshStandardMaterial
          ref={heaterMatRef}
          color="#334155"
          emissive="#5eead4"
          emissiveIntensity={0.5}
          wireframe
        />
      </mesh>
      {/* Glowing perimeter ring */}
      <mesh position={[0, 0.012, 0.078]}>
        <ringGeometry args={[0.054, 0.068, 28]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color="#5eead4"
          transparent
          opacity={0.3}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Status LED */}
      <mesh position={[0.055, -0.048, 0.016]}>
        <sphereGeometry args={[0.014, 12, 12]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#5eead4"
          emissive="#5eead4"
          emissiveIntensity={1.1}
        />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0.02, 0.14]} distance={0.85} intensity={0.4} color="#5eead4" />
      {showLabels && (
        <SensorLabel
          position={[0, -0.13, 0.08]}
          title={`MQ-3 ${alcoholRaw ?? 0}`}
          active={isLive || alcoholDetected || helmetWorn}
          alert={alcoholDetected}
        />
      )}
    </group>
  );
}

/**
 * MPU-6050 6-Axis IMU Module mounted on the upper inner-rear crown.
 */
function MPU6050Module({
  position,
  isLive,
  accelMag,
  gyroMag,
  accidentDetected,
  helmetWorn,
  showLabels,
}) {
  const ledMatRef = useRef();
  const axesRef = useRef();
  const lightRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const motionEnergy = Math.min(1, Math.max(0, ((Number(gyroMag) || 0) / 8000) + Math.abs((Number(accelMag) || 0) - 16384) / 25000));
    const target = accidentDetected
      ? COLORS.accident
      : motionEnergy > 0.35
        ? COLORS.standbyAmber
        : COLORS.holoCyan;

    if (ledMatRef.current) {
      ledMatRef.current.color.lerp(target, 0.16);
      ledMatRef.current.emissive.lerp(target, 0.16);
      ledMatRef.current.emissiveIntensity = accidentDetected
        ? 2.4 + Math.sin(t * 18) * 1.2
        : isLive
          ? 1.15 + motionEnergy * 0.9 + Math.sin(t * 3) * 0.25
          : 0.4;
    }
    if (axesRef.current) {
      const wobble = accidentDetected ? 0.25 : 0.03 + motionEnergy * 0.14;
      axesRef.current.rotation.z = Math.sin(t * (accidentDetected ? 32 : 2.5)) * wobble;
      axesRef.current.rotation.x = Math.cos(t * (accidentDetected ? 28 : 2.1)) * wobble * 0.7;
    }
    if (lightRef.current) {
      lightRef.current.color.lerp(target, 0.16);
      lightRef.current.intensity = accidentDetected ? 1.4 : isLive ? 0.55 + motionEnergy * 0.5 : 0.12;
    }
  });

  return (
    <group position={position} rotation={[-0.45, 0, 0]}>
      {/* GY-521 Blue/Teal PCB */}
      <mesh>
        <boxGeometry args={[0.19, 0.02, 0.15]} />
        <meshStandardMaterial color="#0e4f66" metalness={0.45} roughness={0.38} />
      </mesh>
      {/* Black QFN-24 MPU-6050 chip */}
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[0.055, 0.012, 0.055]} />
        <meshStandardMaterial color="#0f172a" metalness={0.3} roughness={0.3} />
      </mesh>
      {/* 8-pin header */}
      <mesh position={[0, 0.014, -0.058]}>
        <boxGeometry args={[0.14, 0.014, 0.018]} />
        <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* IMU LED */}
      <mesh position={[-0.065, 0.016, 0.045]}>
        <sphereGeometry args={[0.014, 12, 12]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#5eead4"
          emissive="#5eead4"
          emissiveIntensity={1.1}
        />
      </mesh>
      {/* Subtle 3D gyro axis indicators */}
      <group ref={axesRef} position={[0, 0.025, 0]}>
        <mesh position={[0.045, 0, 0]}>
          <boxGeometry args={[0.09, 0.005, 0.005]} />
          <meshBasicMaterial color="#f87171" />
        </mesh>
        <mesh position={[0, 0.045, 0]}>
          <boxGeometry args={[0.005, 0.09, 0.005]} />
          <meshBasicMaterial color="#5eead4" />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <boxGeometry args={[0.005, 0.005, 0.09]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
      </group>
      <pointLight ref={lightRef} position={[0, 0.1, 0]} distance={0.8} intensity={0.4} color="#5eead4" />
      {showLabels && (
        <SensorLabel
          position={[0, 0.13, 0]}
          title="MPU6050"
          active={isLive || helmetWorn}
          alert={accidentDetected}
        />
      )}
    </group>
  );
}

/**
 * Glowing 3D internal wiring harness routing all 4 sensors to the rear ESP32.
 */
function SensorWiringHarness({ touch1, touch2, alcoholDetected, accidentDetected, isLive }) {
  const tubes = useMemo(() => {
    const routes = [
      // Left Touch 1 -> ESP32 back
      [
        new THREE.Vector3(-0.5, -0.22, 0.14),
        new THREE.Vector3(-0.58, -0.28, -0.45),
        new THREE.Vector3(-0.18, -0.28, -1.0),
      ],
      // Right Touch 2 -> ESP32 back
      [
        new THREE.Vector3(0.5, -0.22, 0.14),
        new THREE.Vector3(0.58, -0.28, -0.45),
        new THREE.Vector3(0.18, -0.28, -1.0),
      ],
      // MQ-3 Chin -> inner rim -> ESP32 back
      [
        new THREE.Vector3(0, -0.49, 1.02),
        new THREE.Vector3(-0.52, -0.58, 0.35),
        new THREE.Vector3(-0.48, -0.48, -0.55),
        new THREE.Vector3(-0.08, -0.32, -1.02),
      ],
      // MPU-6050 Crown -> ESP32 back
      [
        new THREE.Vector3(0, 0.72, -0.28),
        new THREE.Vector3(0, 0.36, -0.82),
        new THREE.Vector3(0, -0.18, -1.03),
      ],
    ];
    return routes.map(
      (pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.008, 8, false)
    );
  }, []);

  const mats = useMemo(
    () =>
      Array.from({ length: 4 }, () =>
        new THREE.MeshStandardMaterial({
          color: '#5eead4',
          emissive: '#2dd4bf',
          emissiveIntensity: 0.65,
          transparent: true,
          opacity: 0.78,
        })
      ),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const states = [
      { active: touch1, color: touch1 ? COLORS.touchOn : COLORS.touchOff, boost: touch1 ? 1.55 : 0.3 },
      { active: touch2, color: touch2 ? COLORS.touchOn : COLORS.touchOff, boost: touch2 ? 1.55 : 0.3 },
      {
        active: alcoholDetected || isLive,
        color: alcoholDetected ? COLORS.alcohol : isLive ? COLORS.holoCyan : COLORS.touchOff,
        boost: alcoholDetected ? 1.65 : isLive ? 0.85 : 0.3,
      },
      {
        active: isLive,
        color: isLive ? COLORS.holoCyan : COLORS.touchOff,
        boost: isLive ? 0.95 : 0.3,
      },
    ];

    mats.forEach((mat, i) => {
      const target = accidentDetected ? COLORS.accident : states[i].color;
      mat.color.lerp(target, 0.16);
      mat.emissive.lerp(target, 0.16);
      mat.emissiveIntensity = accidentDetected
        ? 1.8 + Math.sin(t * 16) * 0.9
        : states[i].boost + Math.sin(t * 3 + i) * 0.15;
    });
  });

  return (
    <group>
      {tubes.map((geom, idx) => (
        <mesh key={idx} geometry={geom} material={mats[idx]} />
      ))}
    </group>
  );
}

/**
 * Fallback procedural silhouette shown briefly while the GLB decodes.
 */
function FallbackHelmetMesh() {
  return (
    <mesh scale={[0.92, 0.96, 1.12]}>
      <sphereGeometry args={[0.95, 32, 24]} />
      <meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={0.4} wireframe />
    </mesh>
  );
}

/**
 * Tripo-generated 3D helmet GLB supporting both Hacker Hologram mode & Solid PBR mode.
 */
function TripoHelmetMesh({ holoMode, accidentDetected, alcoholDetected, onStats }) {
  const { scene } = useGLTF(HELMET_MODEL_URL, false, true);
  const { gl } = useThree();
  const holoMatRef = useRef();
  const wireMatRef = useRef();

  const { solidScene, holoScene, wireScene, offset, scale, vertexCount } = useMemo(() => {
    const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy?.() || 4);

    // 1. Solid PBR clone
    const solid = scene.clone(true);
    let verts = 0;
    solid.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.geometry?.attributes?.position) {
        verts += obj.geometry.attributes.position.count;
      }
      if (obj.material) {
        const mat = obj.material.clone();
        mat.envMapIntensity = 1.4;
        if (mat.map) mat.map.anisotropy = maxAnisotropy;
        if (mat.normalMap) mat.normalMap.anisotropy = maxAnisotropy;
        if (mat.roughnessMap) mat.roughnessMap.anisotropy = maxAnisotropy;
        mat.needsUpdate = true;
        obj.material = mat;
      }
    });

    // 2. Translucent Hacker Hologram shell clone (lets internal Touch/IMU sensors show through!)
    const holoMat = new THREE.MeshPhysicalMaterial({
      color: '#2dd4bf',
      emissive: '#0f766e',
      emissiveIntensity: 0.16,
      roughness: 0.34,
      metalness: 0.3,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const holo = scene.clone(true);
    holo.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.material = holoMat;
    });

    // 3. Subtle Wireframe overlay clone (normal blending avoids white blowout)
    const wireMat = new THREE.MeshBasicMaterial({
      color: '#5eead4',
      wireframe: true,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    });
    const wire = scene.clone(true);
    wire.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.material = wireMat;
    });

    const box = new THREE.Box3().setFromObject(solid);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetScale = 2.2 / maxDim;

    holoMatRef.current = holoMat;
    wireMatRef.current = wireMat;

    return {
      solidScene: solid,
      holoScene: holo,
      wireScene: wire,
      scale: targetScale,
      offset: [-center.x * targetScale, -center.y * targetScale + 0.08, -center.z * targetScale],
      vertexCount: verts,
    };
  }, [scene, gl]);

  useEffect(() => {
    if (onStats && vertexCount) onStats(vertexCount);
  }, [onStats, vertexCount]);

  useFrame(({ clock }) => {
    if (!holoMode) return;
    const t = clock.getElapsedTime();
    const target = accidentDetected
      ? COLORS.accident
      : alcoholDetected
        ? COLORS.alcohol
        : COLORS.holoCyan;

    if (holoMatRef.current) {
      holoMatRef.current.color.lerp(target, 0.1);
      holoMatRef.current.emissive.lerp(target, 0.1);
      holoMatRef.current.emissiveIntensity = accidentDetected
        ? 0.4 + Math.sin(t * 16) * 0.2
        : 0.15 + Math.sin(t * 2) * 0.04;
    }
    if (wireMatRef.current) {
      wireMatRef.current.color.lerp(target, 0.1);
    }
  });

  if (holoMode) {
    return (
      <group>
        <primitive object={holoScene} scale={scale} position={offset} />
        <primitive object={wireScene} scale={scale * 1.003} position={offset} />
      </group>
    );
  }

  return <primitive object={solidScene} scale={scale} position={offset} />;
}

/**
 * Main 3D Smart Helmet assembly, hardware modules, & telemetry animation controller.
 */
function SmartHelmetAssembly({
  data,
  connectionState,
  alcoholThreshold,
  holoMode,
  showLabels,
  onStats,
}) {
  const rootRef = useRef();
  const baseGlowRingRef = useRef();
  const bayRingMatRef = useRef();
  const stateLightRef = useRef();
  const rimAccentLightRef = useRef();

  const { camera } = useThree();
  const impactTimerRef = useRef(0);
  const prevAccidentRef = useRef(false);

  const { touch1, touch2, helmetWorn, alcoholRaw, alcoholDetected, accelMag, gyroMag, accidentDetected } = data;
  const isLive = connectionState === 'LIVE' || connectionState === 'DEMO';

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();

    if (accidentDetected && !prevAccidentRef.current) {
      impactTimerRef.current = 1.0;
    }
    prevAccidentRef.current = accidentDetected;

    if (impactTimerRef.current > 0) {
      impactTimerRef.current = Math.max(0, impactTimerRef.current - delta * 0.85);
    }

    // 1. Idle floating + Accident recoil / camera shake
    if (rootRef.current) {
      const floatY = Math.sin(t * 1.45) * 0.05;
      const idleYaw = Math.sin(t * 0.55) * 0.07;
      const idlePitch = Math.cos(t * 0.8) * 0.02;

      if (accidentDetected) {
        const shakeAmp = 0.075 + impactTimerRef.current * 0.11;
        const joltX = Math.sin(t * 46) * shakeAmp;
        const joltY = Math.cos(t * 53) * shakeAmp * 0.65;
        const recoilPitch = -0.2 * (0.45 + Math.abs(Math.sin(t * 12)) * 0.55);
        const recoilRoll = Math.sin(t * 34) * 0.14;

        rootRef.current.position.set(joltX, floatY + joltY, -impactTimerRef.current * 0.22);
        rootRef.current.rotation.set(recoilPitch, idleYaw, recoilRoll);

        camera.position.x += Math.sin(t * 58) * 0.015;
        camera.position.y += Math.cos(t * 62) * 0.012;
      } else {
        rootRef.current.position.x = THREE.MathUtils.lerp(rootRef.current.position.x, 0, 0.12);
        rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, floatY, 0.12);
        rootRef.current.position.z = THREE.MathUtils.lerp(rootRef.current.position.z, 0, 0.12);
        rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, idlePitch, 0.1);
        rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, idleYaw, 0.1);
        rootRef.current.rotation.z = THREE.MathUtils.lerp(rootRef.current.rotation.z, 0, 0.1);
      }
    }

    // 2. State-reactive colors & emissive intensities
    let targetStateColor = COLORS.holoCyan;
    let ringIntensity = 0.45 + Math.sin(t * 1.6) * 0.18;

    if (accidentDetected) {
      const flash = 0.5 + 0.5 * Math.sin(t * 18);
      targetStateColor = COLORS.accident;
      ringIntensity = 0.8 + flash * 1.2;
    } else if (alcoholDetected) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      targetStateColor = COLORS.alcohol;
      ringIntensity = 0.65 + pulse * 0.75;
    } else if (helmetWorn) {
      const readyPulse = 0.5 + 0.5 * Math.sin(t * 2.4);
      targetStateColor = COLORS.ready;
      ringIntensity = 0.55 + readyPulse * 0.3;
    } else {
      const breathe = 0.5 + 0.5 * Math.sin(t * 1.5);
      targetStateColor = breathe > 0.55 ? COLORS.standbyAmber : COLORS.holoCyan;
      ringIntensity = 0.35 + breathe * 0.25;
    }

    if (baseGlowRingRef.current) {
      baseGlowRingRef.current.color.lerp(targetStateColor, 0.14);
      baseGlowRingRef.current.emissive.lerp(targetStateColor, 0.14);
      baseGlowRingRef.current.emissiveIntensity = ringIntensity;
    }

    if (bayRingMatRef.current) {
      bayRingMatRef.current.color.lerp(targetStateColor, 0.12);
      bayRingMatRef.current.opacity = accidentDetected
        ? 0.4 + Math.sin(t * 18) * 0.25
        : helmetWorn
          ? 0.42
          : 0.24;
    }

    if (stateLightRef.current) {
      stateLightRef.current.color.lerp(targetStateColor, 0.12);
      stateLightRef.current.intensity = accidentDetected
        ? 1.7 + Math.sin(t * 18) * 0.8
        : alcoholDetected
          ? 1.25 + Math.sin(t * 7.5) * 0.45
          : helmetWorn
            ? 0.9
            : 0.55;
    }

    if (rimAccentLightRef.current) {
      rimAccentLightRef.current.color.lerp(targetStateColor, 0.1);
      rimAccentLightRef.current.intensity = accidentDetected
        ? 1.4 + Math.sin(t * 18) * 0.65
        : 0.6;
    }
  });

  return (
    <group>
      <group ref={rootRef}>
        <ModelErrorBoundary fallback={<FallbackHelmetMesh />}>
          <Suspense fallback={<FallbackHelmetMesh />}>
            <TripoHelmetMesh
              holoMode={holoMode}
              accidentDetected={accidentDetected}
              alcoholDetected={alcoholDetected}
              onStats={onStats}
            />
          </Suspense>
        </ModelErrorBoundary>

        {/* Holographic hacker projection rays & crown particle sparks */}
        {holoMode && (
          <HoloCrownEffects
            accidentDetected={accidentDetected}
            alcoholDetected={alcoholDetected}
          />
        )}

        {/* 1 & 2. Two Capacitive Touch Sensors INSIDE the helmet cheek liner */}
        <InternalTouchSensor
          position={[-0.5, -0.22, 0.14]}
          rotation={[0, Math.PI / 2, 0]}
          active={touch1}
          label="TOUCH 1"
          showLabels={showLabels}
        />
        <InternalTouchSensor
          position={[0.5, -0.22, 0.14]}
          rotation={[0, -Math.PI / 2, 0]}
          active={touch2}
          label="TOUCH 2"
          showLabels={showLabels}
        />

        {/* 3. ESP32 DevKit Controller on the BACK of the helmet */}
        <ESP32BackModule
          position={[0, -0.28, -1.07]}
          isLive={isLive}
          helmetWorn={helmetWorn}
          accidentDetected={accidentDetected}
          alcoholDetected={alcoholDetected}
          showLabels={showLabels}
        />

        {/* 4. MQ-3 Alcohol Sensor at the FRONT CHIN */}
        <MQ3SensorModule
          position={[0, -0.49, 1.07]}
          isLive={isLive}
          alcoholRaw={alcoholRaw}
          alcoholThreshold={alcoholThreshold}
          alcoholDetected={alcoholDetected}
          helmetWorn={helmetWorn}
          accidentDetected={accidentDetected}
          showLabels={showLabels}
        />

        {/* 5. MPU-6050 6-Axis IMU inside upper-rear crown */}
        <MPU6050Module
          position={[0, 0.72, -0.26]}
          isLive={isLive}
          accelMag={accelMag}
          gyroMag={gyroMag}
          accidentDetected={accidentDetected}
          helmetWorn={helmetWorn}
          showLabels={showLabels}
        />

        {/* Glowing 3D wiring harness connecting sensors -> ESP32 */}
        <SensorWiringHarness
          touch1={touch1}
          touch2={touch2}
          alcoholDetected={alcoholDetected}
          accidentDetected={accidentDetected}
          isLive={isLive}
        />

        {/* Under-collar smart telemetry halo */}
        <mesh position={[0, -0.88, -0.02]} rotation={[Math.PI / 2 + 0.05, 0, 0]}>
          <torusGeometry args={[0.92, 0.014, 16, 64]} />
          <meshStandardMaterial
            ref={baseGlowRingRef}
            color="#5eead4"
            emissive="#2dd4bf"
            emissiveIntensity={1.1}
          />
        </mesh>

        {/* Alcohol rising vapor particles */}
        <AlcoholVaporParticles active={alcoholDetected && !accidentDetected} />

        {/* Dynamic state-colored front & rear rim lights */}
        <pointLight
          ref={stateLightRef}
          position={[0, -0.45, 1.65]}
          distance={5.5}
          intensity={1.4}
          color="#5eead4"
        />
        <pointLight
          ref={rimAccentLightRef}
          position={[0, 0.9, -1.75]}
          distance={5.5}
          intensity={1.2}
          color="#2dd4bf"
        />
      </group>

      {/* Shockwave rings on accident */}
      <ShockwaveRings active={accidentDetected} />

      {/* Grounded contact shadow & holographic telemetry bay ring */}
      <ContactShadows
        position={[0, -1.27, 0]}
        opacity={0.5}
        scale={5.2}
        blur={2.1}
        far={2.6}
        color="#040608"
      />

      <group position={[0, -1.28, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[1.28, 1.32, 72]} />
          <meshBasicMaterial
            ref={bayRingMatRef}
            color="#5eead4"
            transparent
            opacity={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh>
          <ringGeometry args={[1.72, 1.74, 72]} />
          <meshBasicMaterial color="#1f2933" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <circleGeometry args={[1.28, 64]} />
          <meshBasicMaterial color="#0b1014" transparent opacity={0.42} />
        </mesh>
      </group>
    </group>
  );
}

useGLTF.preload(HELMET_MODEL_URL, false, true);

export default function Helmet3D({ data, connectionState = 'DISCONNECTED', alcoholThreshold = 2000 }) {
  const controlsRef = useRef();
  const [autoRotate, setAutoRotate] = useState(true);
  const [holoMode, setHoloMode] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [vertexCount, setVertexCount] = useState(51319);
  const [resetNonce, setResetNonce] = useState(0);
  const [initialCameraPos] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? [0.65, 0.36, 3.65] : DEFAULT_CAMERA_POS
  );

  useEffect(() => {
    if (resetNonce === 0 || !controlsRef.current) return;
    const controls = controlsRef.current;
    const targetPos =
      typeof window !== 'undefined' && window.innerWidth < 640 ? [0.65, 0.36, 3.65] : DEFAULT_CAMERA_POS;
    controls.object.position.set(...targetPos);
    controls.target.set(0, -0.04, 0);
    controls.update();
  }, [resetNonce]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-[radial-gradient(ellipse_at_50%_46%,_rgba(45,212,191,0.12)_0%,_rgba(27,33,37,0.75)_42%,_rgba(9,12,14,0.98)_100%)]">
      {/* Hacker Matrix Falling Code Rain inside the 3D viewport */}
      <MatrixRain className="absolute inset-0 h-full w-full opacity-75" />

      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: initialCameraPos, fov: 38, near: 0.1, far: 50 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.85,
        }}
        className="relative z-10"
      >
        <ambientLight intensity={0.28} />
        <directionalLight
          position={[4.5, 6.5, 4.5]}
          intensity={0.85}
          color="#ccfbf1"
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight position={[-4.5, 3, -3]} intensity={0.5} color="#2dd4bf" />
        <spotLight
          position={[0, 5.5, -2.5]}
          angle={0.55}
          penumbra={0.85}
          intensity={0.65}
          color="#99f6e4"
        />

        {/* Procedural studio Lightformers — softer mint-cyan reflections without blowout */}
        <Environment resolution={256}>
          <Lightformer
            form="rect"
            intensity={1.15}
            color="#ccfbf1"
            position={[0, 5.2, 2.2]}
            rotation={[Math.PI / 2.3, 0, 0]}
            scale={[7, 2.2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.8}
            color="#99f6e4"
            position={[3.8, 2.4, 3.2]}
            rotation={[0, -Math.PI / 3.2, 0]}
            scale={[3.5, 4, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.9}
            color="#2dd4bf"
            position={[-4.2, 2.1, 1.2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[3.2, 3.2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.6}
            color="#14b8a6"
            position={[4.2, 0.8, -2.4]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[4, 2, 1]}
          />
        </Environment>

        <SmartHelmetAssembly
          data={data}
          connectionState={connectionState}
          alcoholThreshold={alcoholThreshold}
          holoMode={holoMode}
          showLabels={showLabels}
          onStats={setVertexCount}
        />

        <OrbitControls
          ref={controlsRef}
          target={[0, -0.04, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          autoRotate={autoRotate && !data.accidentDetected}
          autoRotateSpeed={0.85}
          minDistance={1.9}
          maxDistance={5.5}
          minPolarAngle={Math.PI * 0.16}
          maxPolarAngle={Math.PI * 0.74}
        />
      </Canvas>

      {/* Bottom-left Hacker Vertex & Sensor Readout */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-20 hidden items-center gap-3 rounded-xl border border-teal-400/20 bg-[#0b1012]/80 px-3 py-1.5 font-mono-tech text-[11px] text-teal-200/90 backdrop-blur-md sm:flex">
        <span className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-teal-300" />
          Vertices <strong className="text-teal-100">{vertexCount.toLocaleString()}</strong>
        </span>
        <span className="h-3 w-px bg-teal-400/20" />
        <span className="text-[10px] text-slate-400">
          ESP32 &bull; 2&times;Touch &bull; MQ-3 &bull; MPU6050
        </span>
      </div>

      {/* Bottom-right / Mobile-centered Viewport Controls */}
      <div className="pointer-events-auto absolute right-2 bottom-2.5 left-2 z-20 flex flex-wrap items-center justify-center gap-1.5 sm:right-4 sm:bottom-4 sm:left-auto sm:justify-end sm:gap-2">
        <button
          type="button"
          onClick={() => setHoloMode((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold backdrop-blur-md transition active:scale-95 sm:gap-1.5 sm:rounded-xl sm:px-3 sm:text-[11px] ${
            holoMode
              ? 'border-teal-400/45 bg-teal-500/15 text-teal-200 shadow-[0_0_16px_-6px_rgba(94,234,212,0.5)]'
              : 'border-white/10 bg-[#0c1114]/80 text-slate-300 hover:border-white/20 hover:text-white'
          }`}
          title="Toggle Hacker Hologram X-Ray vs Solid PBR"
        >
          {holoMode ? <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> : <Box className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          <span>{holoMode ? 'Holo' : 'Solid'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowLabels((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold backdrop-blur-md transition active:scale-95 sm:gap-1.5 sm:rounded-xl sm:px-3 sm:text-[11px] ${
            showLabels
              ? 'border-teal-400/40 bg-teal-500/15 text-teal-200'
              : 'border-white/10 bg-[#0c1114]/80 text-slate-300 hover:border-white/20 hover:text-white'
          }`}
          title="Toggle 3D sensor callout labels"
        >
          <Tag className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          <span>Labels</span>
        </button>

        <button
          type="button"
          onClick={() => setAutoRotate((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold backdrop-blur-md transition active:scale-95 sm:gap-1.5 sm:rounded-xl sm:px-3 sm:text-[11px] ${
            autoRotate
              ? 'border-teal-400/40 bg-teal-500/15 text-teal-200'
              : 'border-white/10 bg-[#0c1114]/80 text-slate-300 hover:border-white/20 hover:text-white'
          }`}
          title="Toggle 3D auto-orbit"
        >
          <RotateCw
            className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${autoRotate ? 'animate-spin' : ''}`}
            style={{ animationDuration: '8s' }}
          />
          <span>Orbit</span>
        </button>

        <button
          type="button"
          onClick={() => setResetNonce((n) => n + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0c1114]/80 px-2.5 py-1.5 text-[10px] font-semibold text-slate-300 backdrop-blur-md transition hover:border-white/20 hover:text-white active:scale-95 sm:gap-1.5 sm:rounded-xl sm:px-3 sm:text-[11px]"
          title="Reset camera angle"
        >
          <RotateCcw className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
