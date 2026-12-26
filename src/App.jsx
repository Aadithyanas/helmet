import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Cloud,
  Cpu,
  Flame,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Sliders,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import Helmet3D from './components/Helmet3D';
import MatrixRain from './components/MatrixRain';
import TelemetryCards from './components/TelemetryCards';
import { useHelmetData } from './hooks/useHelmetData';

function getAlertAppearance(data) {
  if (data.accidentDetected) {
    return {
      key: 'accident',
      label: 'CRITICAL IMPACT ALERT',
      bannerClass:
        'border-red-500/60 bg-red-950/75 text-red-100 shadow-[0_0_32px_rgba(239,68,68,0.45)]',
      dotClass: 'bg-red-400',
      pulse: true,
      icon: AlertTriangle,
    };
  }
  if (data.alcoholDetected) {
    return {
      key: 'alcohol',
      label: 'ALCOHOL VAPOR WARNING',
      bannerClass:
        'border-orange-500/55 bg-orange-950/70 text-orange-100 shadow-[0_0_28px_rgba(249,115,22,0.35)]',
      dotClass: 'bg-orange-400',
      pulse: true,
      icon: Flame,
    };
  }
  if (data.helmetWorn) {
    return {
      key: 'ready',
      label: 'SYSTEM READY',
      bannerClass:
        'border-emerald-500/45 bg-emerald-950/60 text-emerald-100 shadow-[0_0_24px_rgba(16,185,129,0.28)]',
      dotClass: 'bg-emerald-400',
      pulse: false,
      icon: ShieldCheck,
    };
  }
  return {
    key: 'standby',
    label: 'WAITING FOR WEARER',
    bannerClass:
      'border-amber-500/35 bg-slate-900/75 text-slate-200 shadow-[0_0_20px_rgba(245,158,11,0.12)]',
    dotClass: 'bg-amber-400',
    pulse: false,
    icon: ShieldOff,
  };
}

export default function App() {
  const {
    dataSource,
    switchToSupabase,
    ipAddress,
    setIpAddress,
    activeIp,
    connectToIp,
    demoMode,
    toggleDemoMode,
    connectionState,
    lastError,
    data,
    motionHistory,
    eventLog,
    clearEventLog,
    alcoholThreshold,
    setAlcoholThreshold,
    demoActions,
  } = useHelmetData();

  const alertUI = getAlertAppearance(data);
  const AlertIcon = alertUI.icon;

  const handleIpSubmit = (e) => {
    e.preventDefault();
    connectToIp(ipAddress);
  };

  const badgeConfig =
    connectionState === 'LIVE'
      ? {
          text: dataSource === 'SUPABASE' ? 'LIVE • CLOUD' : 'LIVE • LAN',
          classes: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
          dot: 'bg-emerald-400',
          Icon: dataSource === 'SUPABASE' ? Cloud : Wifi,
        }
      : connectionState === 'DEMO'
        ? {
            text: 'DEMO',
            classes: 'border-teal-400/40 bg-teal-400/15 text-teal-200',
            dot: 'bg-teal-300',
            Icon: Play,
          }
        : {
            text: 'DISCONNECTED',
            classes: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
            dot: 'bg-rose-400',
            Icon: WifiOff,
          };

  const BadgeIcon = badgeConfig.Icon;

  return (
    <div className="cockpit-grid relative min-h-screen bg-[#0b0e11] text-slate-100 flex flex-col">
      {/* Subtle full-page hacker matrix rain behind cards & viewport */}
      <MatrixRain className="fixed inset-0 z-0 h-full w-full opacity-35" />

      {/* Top Navigation & Connection Bar */}
      <header className="z-30 border-b border-teal-400/15 bg-[#0b0e11]/85 backdrop-blur-xl md:sticky md:top-0">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-2.5 px-3 py-2.5 sm:px-6 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3 md:py-3">
          {/* Brand Title + Mobile Live Badge */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-400/35 bg-gradient-to-br from-teal-400/20 to-emerald-500/10 text-teal-300 shadow-[0_0_20px_-5px_rgba(94,234,212,0.5)] sm:h-10 sm:w-10">
                <Cpu className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display truncate text-sm font-bold tracking-tight text-white sm:text-lg">
                  Smart Helmet AI Telemetry
                </h1>
                <p className="truncate text-[10px] text-teal-200/70 sm:text-[11px]">
                  {demoMode
                    ? 'Interactive Demo Simulator'
                    : dataSource === 'SUPABASE'
                      ? 'Supabase Realtime HTTPS • Live Stream'
                      : `ESP32 Direct LAN • http://${activeIp}/data`}
                </p>
              </div>
            </div>

            {/* Mobile-only compact status badge */}
            <div
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold tracking-wider md:hidden ${badgeConfig.classes}`}
            >
              <span className="relative flex h-2 w-2">
                {connectionState !== 'DISCONNECTED' && (
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${badgeConfig.dot}`}
                  />
                )}
                <span className={`relative inline-flex h-2 w-2 rounded-full ${badgeConfig.dot}`} />
              </span>
              <span className="font-mono-tech">{badgeConfig.text}</span>
            </div>
          </div>

          {/* Connection Controls */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* Supabase Cloud Realtime Button (default for Vercel HTTPS) */}
            <button
              type="button"
              onClick={switchToSupabase}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-95 sm:flex-none sm:px-3.5 ${
                dataSource === 'SUPABASE' && !demoMode
                  ? 'border-teal-400/50 bg-teal-400/20 text-teal-200 shadow-[0_0_20px_-6px_rgba(94,234,212,0.5)]'
                  : 'border-white/10 bg-[#111619]/90 text-slate-300 hover:border-teal-400/30 hover:text-white'
              }`}
              title="Use Supabase Realtime over HTTPS (recommended for Vercel)"
            >
              <Cloud className="h-3.5 w-3.5 shrink-0" />
              <span>Supabase Cloud</span>
            </button>

            {/* Demo Mode Toggle */}
            <button
              type="button"
              onClick={() => toggleDemoMode()}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-95 sm:flex-none sm:px-3.5 ${
                demoMode
                  ? 'border-teal-400/50 bg-teal-400/20 text-teal-200 shadow-[0_0_20px_-6px_rgba(94,234,212,0.55)]'
                  : 'border-white/10 bg-[#111619]/90 text-slate-300 hover:border-teal-400/30 hover:text-white'
              }`}
            >
              <Sliders className="h-3.5 w-3.5 shrink-0" />
              <span>Demo Mode</span>
              <span
                className={`ml-0.5 inline-block h-2 w-2 rounded-full ${
                  demoMode ? 'bg-teal-300' : 'bg-slate-600'
                }`}
              />
            </button>

            <form
              onSubmit={handleIpSubmit}
              className={`flex w-full items-center rounded-xl border p-1 transition sm:w-auto ${
                dataSource === 'LOCAL' && !demoMode
                  ? 'border-teal-400/50 bg-[#111619]/90'
                  : 'border-teal-400/15 bg-[#111619]/90 focus-within:border-teal-400/50'
              }`}
            >
              <span className="pl-2 pr-1 text-[11px] font-medium text-slate-500 select-none sm:pl-2.5 sm:text-xs">
                http://
              </span>
              <input
                type="text"
                value={ipAddress}
                onChange={(e) => setIpAddress(e.target.value)}
                placeholder="10.166.78.140"
                aria-label="ESP32 IP Address"
                className="font-mono-tech min-w-0 flex-1 bg-transparent py-1 text-xs text-slate-100 outline-none sm:w-32 sm:flex-none"
              />
              <span className="pr-2 text-[11px] text-slate-500 select-none sm:text-xs">/data</span>
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-teal-400/20 px-2.5 py-1.5 text-xs font-semibold text-teal-200 transition hover:bg-teal-400/30 active:scale-95 sm:px-3"
              >
                LAN Poll
              </button>
            </form>

            {/* Desktop Live Status Badge */}
            <div
              className={`hidden items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold tracking-wider md:inline-flex ${badgeConfig.classes}`}
              title={
                connectionState === 'DISCONNECTED' && lastError
                  ? dataSource === 'SUPABASE'
                    ? `Supabase Realtime (${lastError})`
                    : `Polling http://${activeIp}/data (${lastError})`
                  : undefined
              }
            >
              <span className="relative flex h-2 w-2">
                {connectionState !== 'DISCONNECTED' && (
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${badgeConfig.dot}`}
                  />
                )}
                <span className={`relative inline-flex h-2 w-2 rounded-full ${badgeConfig.dot}`} />
              </span>
              <BadgeIcon className="h-3.5 w-3.5" />
              <span className="font-mono-tech">{badgeConfig.text}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto grid w-full max-w-[1680px] flex-1 grid-cols-1 gap-4 px-3 py-4 sm:gap-5 sm:px-6 sm:py-5 lg:grid-cols-12 lg:items-stretch">
        {/* Centerpiece: Large Interactive 3D Helmet Viewport */}
        <section className="relative flex min-h-[380px] flex-col overflow-hidden rounded-2xl border border-teal-400/20 bg-[#0d1215]/90 shadow-[0_0_45px_-18px_rgba(94,234,212,0.3)] backdrop-blur-xl sm:min-h-[520px] sm:rounded-3xl lg:col-span-7 lg:min-h-[calc(100vh-116px)]">
          {/* Floating Status Banner */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 sm:top-4 sm:left-4 sm:right-4 sm:gap-3">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${alertUI.key}-${data.status}`}
                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: alertUI.pulse ? [1, 1.015, 1] : 1,
                }}
                exit={{ opacity: 0, y: -6 }}
                transition={{
                  duration: 0.25,
                  scale: alertUI.pulse
                    ? { repeat: Infinity, duration: 1.1, ease: 'easeInOut' }
                    : undefined,
                }}
                className={`pointer-events-auto flex max-w-full items-center gap-2.5 rounded-xl border px-3 py-2 backdrop-blur-xl sm:gap-3 sm:rounded-2xl sm:px-4 sm:py-2.5 ${alertUI.bannerClass}`}
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/25 sm:h-8 sm:w-8 sm:rounded-xl">
                  <AlertIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2 ${alertUI.dotClass}`} />
                    <span className="truncate text-[9px] font-bold uppercase tracking-widest opacity-80 sm:text-[10px]">
                      {alertUI.label}
                    </span>
                  </div>
                  <p className="font-display truncate text-xs font-semibold tracking-wide sm:text-base">
                    {data.status}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Quick Sensor Legend / Disconnected Helper */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-300 backdrop-blur-md sm:gap-3 sm:px-3 sm:py-1.5 sm:text-[11px]">
                <span className="flex items-center gap-1">
                  <span
                    className={`h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${
                      data.touch1 ? 'bg-emerald-400' : 'bg-slate-600'
                    }`}
                  />
                  T1
                </span>
                <span className="flex items-center gap-1">
                  <span
                    className={`h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${
                      data.touch2 ? 'bg-emerald-400' : 'bg-slate-600'
                    }`}
                  />
                  T2
                </span>
                <span className="h-3 w-px bg-white/10" />
                <span className="flex items-center gap-1">
                  <span
                    className={`h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${
                      data.alcoholDetected ? 'bg-orange-400' : 'bg-teal-300/70'
                    }`}
                  />
                  MQ3
                </span>
                <span className="h-3 w-px bg-white/10" />
                <span className="flex items-center gap-1">
                  <span
                    className={`h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${
                      data.accidentDetected ? 'bg-red-400' : 'bg-sky-400/80'
                    }`}
                  />
                  MPU
                </span>
                <span className="hidden h-3 w-px bg-white/10 sm:inline-block" />
                <span className="hidden items-center gap-1.5 sm:flex">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      connectionState === 'LIVE'
                        ? 'bg-emerald-400'
                        : connectionState === 'DEMO'
                          ? 'bg-teal-300'
                          : 'bg-slate-600'
                    }`}
                  />
                  ESP32
                </span>
                <span className="hidden h-3 w-px bg-white/10 md:inline-block" />
                <span className="hidden text-slate-400 md:inline">Drag to Orbit &bull; Scroll to Zoom</span>
              </div>

              {connectionState === 'DISCONNECTED' && !demoMode && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-slate-950/85 px-2.5 py-1.5 text-[11px] text-slate-300 backdrop-blur-md sm:px-3 sm:text-xs">
                  <Radio className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>
                    {dataSource === 'SUPABASE'
                      ? `Supabase reconnecting${lastError ? ` (${lastError})` : ''}`
                      : (
                        <>
                          ESP32 offline at <code className="font-mono-tech text-amber-200">{activeIp}</code>
                        </>
                      )}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleDemoMode(true)}
                    className="rounded-lg bg-teal-400/20 px-2 py-1 text-[10px] font-semibold text-teal-200 transition hover:bg-teal-400/30 sm:px-2.5 sm:text-[11px]"
                  >
                    Demo Mode
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3D Canvas */}
          <div className="h-[380px] w-full flex-1 sm:h-[500px] lg:h-auto">
            <Helmet3D
              data={data}
              connectionState={connectionState}
              alcoholThreshold={alcoholThreshold}
            />
          </div>

          {/* Demo Mode Interactive Simulation Bar */}
          <AnimatePresence>
            {demoMode && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                transition={{ duration: 0.25 }}
                className="relative z-20 border-t border-cyan-500/20 bg-slate-950/85 px-4 py-3 backdrop-blur-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                      Demo Simulator:
                    </span>

                    <button
                      type="button"
                      onClick={demoActions.setNormalWorn}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25 active:scale-95"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Normal (Worn)
                    </button>

                    <button
                      type="button"
                      onClick={demoActions.setHelmetOff}
                      className="rounded-lg border border-slate-600/50 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700/80 active:scale-95"
                    >
                      Helmet Off
                    </button>

                    <button
                      type="button"
                      onClick={demoActions.toggleTouch1}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition active:scale-95 ${
                        data.touch1
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-white/10 bg-slate-900 text-slate-400'
                      }`}
                    >
                      Touch 1: {data.touch1 ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      onClick={demoActions.toggleTouch2}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition active:scale-95 ${
                        data.touch2
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-white/10 bg-slate-900 text-slate-400'
                      }`}
                    >
                      Touch 2: {data.touch2 ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      onClick={demoActions.toggleAlcohol}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                        data.alcoholDetected
                          ? 'border-orange-500/60 bg-orange-500/25 text-orange-200 shadow-[0_0_16px_-4px_rgba(249,115,22,0.7)]'
                          : 'border-orange-500/30 bg-orange-500/10 text-orange-300 hover:bg-orange-500/20'
                      }`}
                    >
                      <Flame className="h-3.5 w-3.5" />
                      {data.alcoholDetected ? 'Clear Alcohol' : 'Trigger Alcohol'}
                    </button>

                    <button
                      type="button"
                      onClick={demoActions.simulateMotionSpike}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 active:scale-95"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      Motion Spike
                    </button>

                    <button
                      type="button"
                      onClick={demoActions.toggleAccident}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                        data.accidentDetected
                          ? 'border-red-500/70 bg-red-500/30 text-red-100 shadow-[0_0_18px_-4px_rgba(239,68,68,0.8)]'
                          : 'border-red-500/35 bg-red-500/15 text-red-300 hover:bg-red-500/25'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5" />
                      {data.accidentDetected ? 'Reset Accident' : 'Trigger Accident'}
                    </button>
                  </div>

                  {/* Live Alcohol Raw Slider */}
                  <div className="flex items-center gap-2.5 text-xs text-slate-300">
                    <span className="text-slate-400">MQ-3 Raw:</span>
                    <input
                      type="range"
                      min={0}
                      max={4095}
                      step={25}
                      value={data.alcoholRaw}
                      onChange={(e) => demoActions.setAlcoholRawDemo(e.target.value)}
                      className="w-28 accent-orange-400"
                    />
                    <span className="font-mono-tech w-11 text-right text-slate-200">
                      {data.alcoholRaw}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Telemetry Cards Beside 3D Helmet */}
        <div className="lg:col-span-5 flex flex-col">
          <TelemetryCards
            data={data}
            motionHistory={motionHistory}
            eventLog={eventLog}
            onClearLog={clearEventLog}
            alcoholThreshold={alcoholThreshold}
            onChangeAlcoholThreshold={setAlcoholThreshold}
          />
        </div>
      </main>
    </div>
  );
}
