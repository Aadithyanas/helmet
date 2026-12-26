import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Clock,
  Fingerprint,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  ACCEL_IMPACT_THRESHOLD,
  GYRO_IMPACT_THRESHOLD,
} from '../hooks/useHelmetData';

const cardVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.06, duration: 0.35, ease: 'easeOut' },
  }),
};

function MiniSparkline({ values, threshold, color = '#38bdf8' }) {
  const width = 180;
  const height = 42;
  const maxVal = Math.max(threshold * 1.1, ...values, 1);

  const points = values.map((v, idx) => {
    const x = values.length <= 1 ? width : (idx / (values.length - 1)) * width;
    const clamped = Math.min(Math.max(v, 0), maxVal);
    const y = height - (clamped / maxVal) * (height - 6) - 3;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const thresholdY = height - (threshold / maxVal) * (height - 6) - 3;
  const polylinePoints = points.join(' ');
  const areaPoints = `0,${height} ${polylinePoints} ${width},${height}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-11 w-full overflow-visible"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {/* Threshold dashed guide */}
      <line
        x1="0"
        y1={thresholdY}
        x2={width}
        y2={thresholdY}
        stroke="rgba(239, 68, 68, 0.45)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      {/* Area fill */}
      <polygon points={areaPoints} fill={`url(#grad-${color.replace('#', '')})`} />
      {/* Sparkline trace */}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={polylinePoints}
      />
    </svg>
  );
}

export default function TelemetryCards({
  data,
  motionHistory,
  eventLog,
  onClearLog,
  alcoholThreshold,
  onChangeAlcoholThreshold,
}) {
  const {
    touch1,
    touch2,
    helmetWorn,
    alcoholRaw,
    alcoholDetected,
    accelMag,
    gyroMag,
    accidentDetected,
  } = data;

  const safeThreshold = Math.max(100, Number(alcoholThreshold) || 2000);
  const alcoholMaxScale = Math.max(safeThreshold * 1.5, 4095);
  const alcoholPercent = Math.min(100, (alcoholRaw / alcoholMaxScale) * 100);
  const thresholdMarkerPercent = Math.min(96, (safeThreshold / alcoholMaxScale) * 100);
  const isOverAlcoholThreshold = alcoholDetected || alcoholRaw >= safeThreshold;

  const accelPercent = Math.min(100, (accelMag / ACCEL_IMPACT_THRESHOLD) * 100);
  const gyroPercent = Math.min(100, (gyroMag / GYRO_IMPACT_THRESHOLD) * 100);

  const accelSeries = motionHistory.map((m) => m.accelMag);
  const gyroSeries = motionHistory.map((m) => m.gyroMag);

  return (
    <section className="grid h-full grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
      {/* 1. Helmet Fit (Dual Touch) */}
      <motion.div
        custom={0}
        initial="hidden"
        animate="visible"
        variants={cardVariants}
        className={`relative flex flex-col justify-between rounded-2xl border p-4 backdrop-blur-xl transition-colors duration-300 sm:p-5 ${
          helmetWorn
            ? 'border-teal-400/40 bg-[#10171a]/80 shadow-[0_0_28px_-12px_rgba(94,234,212,0.45)]'
            : 'border-teal-400/15 bg-[#0f1418]/75'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                helmetWorn
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                  : 'border-slate-700 bg-slate-800/70 text-slate-400'
              }`}
            >
              <Fingerprint className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold tracking-wide text-slate-100">
                Helmet Fit
              </h3>
              <p className="text-xs text-slate-400">Dual Capacitive Touch</p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${
              helmetWorn
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            {helmetWorn ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5" /> Worn
              </>
            ) : (
              <>
                <ShieldAlert className="h-3.5 w-3.5" /> Not Worn
              </>
            )}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {[
            { label: 'Touch 1', side: 'Left Pad', active: touch1 },
            { label: 'Touch 2', side: 'Right Pad', active: touch2 },
          ].map((sensor) => (
            <div
              key={sensor.label}
              className={`flex flex-col justify-between rounded-xl border px-3 py-2.5 transition-all duration-300 ${
                sensor.active
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-white/5 bg-slate-950/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">{sensor.label}</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    sensor.active
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                      : 'bg-slate-600'
                  }`}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[10px] text-slate-500">{sensor.side}</span>
                <span
                  className={`font-mono-tech text-[11px] font-semibold ${
                    sensor.active ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {sensor.active ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11px] text-slate-400">
          {helmetWorn
            ? 'Both cheek sensors confirm secure helmet strap & fit.'
            : touch1 || touch2
              ? 'Partial contact detected — verify both temple pads.'
              : 'Waiting for rider to wear helmet.'}
        </p>
      </motion.div>

      {/* 2. Alcohol Sensor (MQ-3) */}
      <motion.div
        custom={1}
        initial="hidden"
        animate="visible"
        variants={cardVariants}
        className={`relative flex flex-col justify-between rounded-2xl border p-4 backdrop-blur-xl transition-colors duration-300 sm:p-5 ${
          isOverAlcoholThreshold
            ? 'border-orange-500/45 bg-orange-950/25 shadow-[0_0_32px_-10px_rgba(249,115,22,0.5)]'
            : 'border-teal-400/15 bg-[#0f1418]/75'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                isOverAlcoholThreshold
                  ? 'border-orange-500/40 bg-orange-500/15 text-orange-400'
                  : 'border-cyan-500/25 bg-cyan-500/10 text-cyan-400'
              }`}
            >
              <FlaskConical className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold tracking-wide text-slate-100">
                Alcohol Sensor
              </h3>
              <p className="text-xs text-slate-400">MQ-3 Breath Array</p>
            </div>
          </div>

          <motion.span
            animate={isOverAlcoholThreshold ? { scale: [1, 1.05, 1] } : { scale: 1 }}
            transition={{ repeat: isOverAlcoholThreshold ? Infinity : 0, duration: 1.2 }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${
              isOverAlcoholThreshold
                ? 'border-orange-500/50 bg-orange-500/20 text-orange-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {isOverAlcoholThreshold ? (
              <>
                <Wind className="h-3.5 w-3.5" /> Detected
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Clear
              </>
            )}
          </motion.span>
        </div>

        <div className="mt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="font-mono-tech text-2xl font-bold text-slate-100">
                {alcoholRaw.toLocaleString()}
              </span>
              <span className="ml-1.5 text-xs text-slate-400">raw ADC</span>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span>Limit:</span>
              <input
                type="number"
                min={100}
                max={4095}
                step={50}
                value={alcoholThreshold}
                onChange={(e) => onChangeAlcoholThreshold(Number(e.target.value) || 2000)}
                className="font-mono-tech w-16 rounded-md border border-white/10 bg-slate-950/70 px-1.5 py-0.5 text-right text-xs text-slate-200 outline-none focus:border-cyan-400/60"
              />
            </label>
          </div>

          {/* Progress gauge with threshold tick */}
          <div className="relative mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-950/80 ring-1 ring-white/5">
            <motion.div
              className={`h-full rounded-full ${
                isOverAlcoholThreshold
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                  : 'bg-gradient-to-r from-cyan-500 to-emerald-400'
              }`}
              initial={false}
              animate={{ width: `${alcoholPercent}%` }}
              transition={{ duration: 0.25 }}
            />
            <div
              title={`Threshold: ${safeThreshold}`}
              style={{ left: `${thresholdMarkerPercent}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.9)]"
            />
          </div>

          <div className="mt-1.5 flex justify-between text-[10px] text-slate-500 font-mono-tech">
            <span>0</span>
            <span className="text-rose-300/80">Threshold {safeThreshold}</span>
            <span>{Math.round(alcoholMaxScale)}</span>
          </div>
        </div>
      </motion.div>

      {/* 3. Impact & Motion (MPU6050) */}
      <motion.div
        custom={2}
        initial="hidden"
        animate="visible"
        variants={cardVariants}
        className={`relative flex flex-col justify-between rounded-2xl border p-4 backdrop-blur-xl transition-colors duration-300 sm:p-5 ${
          accidentDetected
            ? 'border-red-500/50 bg-red-950/30 shadow-[0_0_36px_-10px_rgba(239,68,68,0.6)]'
            : 'border-teal-400/15 bg-[#0f1418]/75'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                accidentDetected
                  ? 'border-red-500/50 bg-red-500/20 text-red-400'
                  : 'border-sky-500/25 bg-sky-500/10 text-sky-400'
              }`}
            >
              <Activity className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold tracking-wide text-slate-100">
                Impact &amp; Motion
              </h3>
              <p className="text-xs text-slate-400">MPU6050 6-Axis IMU</p>
            </div>
          </div>

          {accidentDetected ? (
            <motion.span
              animate={{ opacity: [1, 0.45, 1] }}
              transition={{ repeat: Infinity, duration: 0.7 }}
              className="inline-flex items-center gap-1 rounded-full border border-red-500/50 bg-red-500/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-red-300"
            >
              <AlertOctagon className="h-3.5 w-3.5" /> Impact
            </motion.span>
          ) : (
            <span className="rounded-full border border-slate-700/80 bg-slate-800/60 px-2.5 py-1 text-[11px] font-medium text-slate-300">
              Nominal
            </span>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {/* Accel row */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Accel Mag</span>
              <span className="font-mono-tech font-semibold text-sky-300">
                {accelMag.toLocaleString()}{' '}
                <span className="text-[10px] font-normal text-slate-500">
                  / {ACCEL_IMPACT_THRESHOLD.toLocaleString()}
                </span>
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-950/80">
              <motion.div
                className={`h-full rounded-full ${
                  accelMag >= ACCEL_IMPACT_THRESHOLD ? 'bg-red-500' : 'bg-sky-400'
                }`}
                initial={false}
                animate={{ width: `${accelPercent}%` }}
                transition={{ duration: 0.2 }}
              />
            </div>
            <MiniSparkline
              values={accelSeries}
              threshold={ACCEL_IMPACT_THRESHOLD}
              color={accidentDetected ? '#ef4444' : '#38bdf8'}
            />
          </div>

          {/* Gyro row */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Gyro Mag</span>
              <span className="font-mono-tech font-semibold text-violet-300">
                {gyroMag.toLocaleString()}{' '}
                <span className="text-[10px] font-normal text-slate-500">
                  / {GYRO_IMPACT_THRESHOLD.toLocaleString()}
                </span>
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-950/80">
              <motion.div
                className={`h-full rounded-full ${
                  gyroMag >= GYRO_IMPACT_THRESHOLD ? 'bg-red-500' : 'bg-violet-400'
                }`}
                initial={false}
                animate={{ width: `${gyroPercent}%` }}
                transition={{ duration: 0.2 }}
              />
            </div>
            <MiniSparkline
              values={gyroSeries}
              threshold={GYRO_IMPACT_THRESHOLD}
              color={accidentDetected ? '#ef4444' : '#a78bfa'}
            />
          </div>
        </div>
      </motion.div>

      {/* 4. Event Log */}
      <motion.div
        custom={3}
        initial="hidden"
        animate="visible"
        variants={cardVariants}
        className="flex flex-col rounded-2xl border border-teal-400/15 bg-[#0f1418]/75 p-5 backdrop-blur-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-slate-800/80 text-slate-300">
              <Clock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold tracking-wide text-slate-100">
                Event Log
              </h3>
              <p className="text-xs text-slate-400">Major State Transitions</p>
            </div>
          </div>

          {eventLog.length > 0 && (
            <button
              type="button"
              onClick={onClearLog}
              title="Clear Event Log"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800/60 px-2 py-1 text-[11px] text-slate-400 transition hover:border-white/20 hover:text-slate-200"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>

        <div className="mt-3 max-h-48 flex-1 space-y-2 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {eventLog.length === 0 ? (
              <div className="flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-slate-950/35 px-4 text-center">
                <p className="text-xs font-medium text-slate-400">No major events recorded</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Logs Helmet Worn, Removed, Alcohol, and Accident transitions.
                </p>
              </div>
            ) : (
              eventLog.map((entry) => {
                const badgeStyle =
                  entry.severity === 'danger'
                    ? 'border-red-500/40 bg-red-500/15 text-red-300'
                    : entry.severity === 'warning'
                      ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                      : entry.severity === 'success'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-600/50 bg-slate-800/80 text-slate-300';

                return (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-xl border border-white/5 bg-slate-950/55 px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badgeStyle}`}
                      >
                        {entry.type}
                      </span>
                      <span className="font-mono-tech text-[11px] text-slate-500">
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{entry.detail}</p>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </section>
  );
}
