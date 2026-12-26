import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

export const DEFAULT_ESP32_IP = '10.166.78.140';
export const DEFAULT_ALCOHOL_THRESHOLD = 2000;
export const ACCEL_IMPACT_THRESHOLD = 42000;
export const GYRO_IMPACT_THRESHOLD = 28000;

export const INITIAL_HELMET_DATA = {
  touch1: false,
  touch2: false,
  helmetWorn: false,
  alcoholRaw: 0,
  alcoholDetected: false,
  accelMag: 0,
  gyroMag: 0,
  accidentDetected: false,
  status: 'Waiting for helmet...',
};

const MAX_HISTORY_POINTS = 32;
const MAX_EVENT_LOG = 50;

function normalizeEndpoint(ipInput) {
  const trimmed = (ipInput || DEFAULT_ESP32_IP).trim().replace(/\/+$/, '');
  if (!trimmed) return `http://${DEFAULT_ESP32_IP}/data`;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withProtocol.endsWith('/data') ? withProtocol : `${withProtocol}/data`;
}

function sanitizePayload(raw) {
  const touch1 = Boolean(raw?.touch1);
  const touch2 = Boolean(raw?.touch2);
  const helmetWorn = Boolean(raw?.helmetWorn ?? raw?.helmet_worn);
  const rawAlcohol = raw?.alcoholRaw ?? raw?.alcohol_raw;
  const alcoholRaw = Number.isFinite(Number(rawAlcohol)) ? Number(rawAlcohol) : 0;
  const alcoholDetected = Boolean(raw?.alcoholDetected ?? raw?.alcohol_detected);
  const rawAccel = raw?.accelMag ?? raw?.accel_mag;
  const accelMag = Number.isFinite(Number(rawAccel)) ? Number(rawAccel) : 0;
  const rawGyro = raw?.gyroMag ?? raw?.gyro_mag;
  const gyroMag = Number.isFinite(Number(rawGyro)) ? Number(rawGyro) : 0;
  const accidentDetected = Boolean(raw?.accidentDetected ?? raw?.accident_detected);
  const status =
    typeof raw?.status === 'string' && raw.status.trim().length > 0
      ? raw.status.trim()
      : accidentDetected
        ? 'CRITICAL — ACCIDENT DETECTED'
        : alcoholDetected
          ? 'WARNING — ALCOHOL DETECTED'
          : helmetWorn
            ? 'READY — HELMET WORN'
            : 'STANDBY — HELMET OFF';

  return {
    touch1,
    touch2,
    helmetWorn,
    alcoholRaw,
    alcoholDetected,
    accelMag,
    gyroMag,
    accidentDetected,
    status,
  };
}

function formatTimestamp(date = new Date()) {
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function computeDemoStatus({ touch1, touch2, helmetWorn, alcoholDetected, accidentDetected }) {
  if (accidentDetected) return 'CRITICAL — ACCIDENT DETECTED!';
  if (alcoholDetected) return 'WARNING — ALCOHOL VAPOR DETECTED';
  if (helmetWorn) return 'READY — HELMET SECURED';
  if (touch1 || touch2) return 'CHECK FIT — ONE TOUCH SENSOR OPEN';
  return 'STANDBY — HELMET NOT WORN';
}

export function useHelmetData() {
  const [dataSource, setDataSource] = useState('SUPABASE'); // 'SUPABASE' | 'LOCAL'
  const [ipAddress, setIpAddress] = useState(DEFAULT_ESP32_IP);
  const [activeIp, setActiveIp] = useState(DEFAULT_ESP32_IP);
  const [demoMode, setDemoMode] = useState(false);
  const [connectionState, setConnectionState] = useState('DISCONNECTED'); // 'LIVE' | 'DISCONNECTED' | 'DEMO'
  const [lastError, setLastError] = useState(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [alcoholThreshold, setAlcoholThreshold] = useState(DEFAULT_ALCOHOL_THRESHOLD);

  const [data, setData] = useState(INITIAL_HELMET_DATA);
  const [motionHistory, setMotionHistory] = useState(() =>
    Array.from({ length: 16 }, () => ({ accelMag: 0, gyroMag: 0 }))
  );
  const [eventLog, setEventLog] = useState([]);

  const prevPayloadRef = useRef(INITIAL_HELMET_DATA);
  const spikeTimeoutRef = useRef(null);

  const appendMajorEvents = useCallback((prev, next) => {
    const newEntries = [];
    const time = formatTimestamp();

    if (prev.helmetWorn !== next.helmetWorn) {
      newEntries.push({
        id: `${Date.now()}-helmet-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: time,
        type: next.helmetWorn ? 'Helmet Worn' : 'Helmet Removed',
        severity: next.helmetWorn ? 'success' : 'neutral',
        detail: next.helmetWorn
          ? 'Dual touch pads engaged (T1 & T2 active)'
          : 'Wearer contact released',
      });
    }

    if (!prev.alcoholDetected && next.alcoholDetected) {
      newEntries.push({
        id: `${Date.now()}-alcohol-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: time,
        type: 'Alcohol Detected',
        severity: 'warning',
        detail: `MQ-3 reading ${next.alcoholRaw} exceeded safe limit`,
      });
    }

    if (!prev.accidentDetected && next.accidentDetected) {
      newEntries.push({
        id: `${Date.now()}-accident-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: time,
        type: 'Accident Detected',
        severity: 'danger',
        detail: `Impact spike: Accel ${next.accelMag.toLocaleString()} / Gyro ${next.gyroMag.toLocaleString()}`,
      });
    }

    if (newEntries.length > 0) {
      setEventLog((current) => [...newEntries.reverse(), ...current].slice(0, MAX_EVENT_LOG));
    }
  }, []);

  const commitIfChanged = useCallback(
    (candidate, forceTimestamp = false) => {
      const next = sanitizePayload(candidate);
      const prev = prevPayloadRef.current;

      const hasChanged =
        prev.touch1 !== next.touch1 ||
        prev.touch2 !== next.touch2 ||
        prev.helmetWorn !== next.helmetWorn ||
        prev.alcoholRaw !== next.alcoholRaw ||
        prev.alcoholDetected !== next.alcoholDetected ||
        prev.accelMag !== next.accelMag ||
        prev.gyroMag !== next.gyroMag ||
        prev.accidentDetected !== next.accidentDetected ||
        prev.status !== next.status;

      if (!hasChanged && !forceTimestamp) return false;

      if (hasChanged) {
        appendMajorEvents(prev, next);
        prevPayloadRef.current = next;
        setData(next);
        setMotionHistory((hist) =>
          [...hist, { accelMag: next.accelMag, gyroMag: next.gyroMag }].slice(-MAX_HISTORY_POINTS)
        );
      }
      setLastUpdatedAt(candidate?.updated_at || new Date().toISOString());
      return true;
    },
    [appendMajorEvents]
  );

  // Supabase Realtime subscription over HTTPS (works on Vercel and localhost)
  useEffect(() => {
    if (demoMode || dataSource !== 'SUPABASE') return undefined;

    let isCancelled = false;

    const loadInitialRow = async () => {
      try {
        const { data: row, error } = await supabase
          .from('helmet_status')
          .select('*')
          .eq('id', 1)
          .single();

        if (isCancelled) return;
        if (error) throw error;

        if (row) {
          setConnectionState('LIVE');
          setLastError(null);
          commitIfChanged(row, true);
        }
      } catch (err) {
        if (isCancelled) return;
        setConnectionState('DISCONNECTED');
        setLastError(err?.message || 'Failed to read helmet_status');
      }
    };

    loadInitialRow();

    const channel = supabase
      .channel('helmet_status_row_1')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'helmet_status',
          filter: 'id=eq.1',
        },
        (payload) => {
          if (isCancelled || !payload?.new) return;
          setConnectionState('LIVE');
          setLastError(null);
          commitIfChanged(payload.new, true);
        }
      )
      .subscribe((status, err) => {
        if (isCancelled) return;
        if (status === 'SUBSCRIBED') {
          setConnectionState('LIVE');
          setLastError(null);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setConnectionState('DISCONNECTED');
          setLastError(err?.message || `Realtime ${status.toLowerCase()}`);
        }
      });

    return () => {
      isCancelled = true;
      supabase.removeChannel(channel);
    };
  }, [dataSource, demoMode, commitIfChanged]);

  // Optional direct LAN ESP32 HTTP polling loop (for local HTTP development only)
  useEffect(() => {
    if (demoMode || dataSource !== 'LOCAL') return undefined;

    let isCancelled = false;
    let inFlight = false;
    const endpoint = normalizeEndpoint(activeIp);

    const pollEsp32 = async () => {
      if (inFlight) return;
      inFlight = true;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200);

      try {
        const response = await fetch(endpoint, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const json = await response.json();
        if (isCancelled) return;

        setConnectionState('LIVE');
        setLastError(null);
        commitIfChanged(json, true);
      } catch (err) {
        if (isCancelled) return;
        setConnectionState('DISCONNECTED');
        setLastError(err?.name === 'AbortError' ? 'Request timed out' : err?.message || 'Unreachable');
      } finally {
        clearTimeout(timeoutId);
        inFlight = false;
      }
    };

    pollEsp32();
    const intervalId = setInterval(pollEsp32, 500);

    return () => {
      isCancelled = true;
      clearInterval(intervalId);
    };
  }, [activeIp, dataSource, demoMode, commitIfChanged]);

  // Sync Demo Mode connectionState badge
  useEffect(() => {
    if (demoMode) {
      setConnectionState('DEMO');
      setLastError(null);
    }
  }, [demoMode]);

  // Cleanup spike timer on unmount
  useEffect(() => {
    return () => {
      if (spikeTimeoutRef.current) clearTimeout(spikeTimeoutRef.current);
    };
  }, []);

  const switchToSupabase = useCallback(() => {
    setDataSource('SUPABASE');
    setDemoMode(false);
    setLastError(null);
  }, []);

  const connectToIp = useCallback(
    (customIp) => {
      const target = (customIp ?? ipAddress).trim() || DEFAULT_ESP32_IP;
      setIpAddress(target);
      setActiveIp(target);
      setDataSource('LOCAL');
      setDemoMode(false);
    },
    [ipAddress]
  );

  const toggleDemoMode = useCallback(
    (forceValue) => {
      setDemoMode((prev) => {
        const nextMode = typeof forceValue === 'boolean' ? forceValue : !prev;
        if (nextMode) {
          setConnectionState('DEMO');
          setLastError(null);
          const initialDemo = {
            touch1: true,
            touch2: true,
            helmetWorn: true,
            alcoholRaw: 380,
            alcoholDetected: false,
            accelMag: 9850,
            gyroMag: 420,
            accidentDetected: false,
            status: 'READY — HELMET SECURED (DEMO)',
          };
          commitIfChanged(initialDemo);
        } else {
          setConnectionState('DISCONNECTED');
        }
        return nextMode;
      });
    },
    [commitIfChanged]
  );

  // Demo Mode simulation controls
  const updateDemoState = useCallback(
    (updater) => {
      if (!demoMode) return;
      const current = prevPayloadRef.current;
      const draft = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
      const helmetWorn =
        'helmetWorn' in draft ? Boolean(draft.helmetWorn) : Boolean(draft.touch1 && draft.touch2);
      const next = {
        ...draft,
        helmetWorn,
        status: draft.status ?? computeDemoStatus({ ...draft, helmetWorn }),
      };
      commitIfChanged(next);
    },
    [demoMode, commitIfChanged]
  );

  const demoActions = {
    setNormalWorn: () =>
      updateDemoState({
        touch1: true,
        touch2: true,
        helmetWorn: true,
        alcoholRaw: 380,
        alcoholDetected: false,
        accelMag: 9850,
        gyroMag: 420,
        accidentDetected: false,
        status: 'READY — HELMET SECURED',
      }),
    setHelmetOff: () =>
      updateDemoState({
        touch1: false,
        touch2: false,
        helmetWorn: false,
        alcoholRaw: 290,
        alcoholDetected: false,
        accelMag: 9780,
        gyroMag: 90,
        accidentDetected: false,
        status: 'STANDBY — HELMET NOT WORN',
      }),
    toggleTouch1: () =>
      updateDemoState((cur) => {
        const touch1 = !cur.touch1;
        const helmetWorn = touch1 && cur.touch2;
        return {
          ...cur,
          touch1,
          helmetWorn,
          status: computeDemoStatus({ ...cur, touch1, helmetWorn }),
        };
      }),
    toggleTouch2: () =>
      updateDemoState((cur) => {
        const touch2 = !cur.touch2;
        const helmetWorn = cur.touch1 && touch2;
        return {
          ...cur,
          touch2,
          helmetWorn,
          status: computeDemoStatus({ ...cur, touch2, helmetWorn }),
        };
      }),
    toggleAlcohol: () =>
      updateDemoState((cur) => {
        const alcoholDetected = !cur.alcoholDetected;
        const alcoholRaw = alcoholDetected
          ? Math.max(alcoholThreshold + 650, 2650)
          : Math.min(410, Math.floor(alcoholThreshold * 0.25));
        return {
          ...cur,
          alcoholDetected,
          alcoholRaw,
          status: computeDemoStatus({ ...cur, alcoholDetected }),
        };
      }),
    setAlcoholRawDemo: (rawVal) =>
      updateDemoState((cur) => {
        const alcoholRaw = Number(rawVal);
        const alcoholDetected = alcoholRaw >= alcoholThreshold;
        return {
          ...cur,
          alcoholRaw,
          alcoholDetected,
          status: computeDemoStatus({ ...cur, alcoholDetected }),
        };
      }),
    toggleAccident: () =>
      updateDemoState((cur) => {
        const accidentDetected = !cur.accidentDetected;
        const accelMag = accidentDetected ? 48600 : 9850;
        const gyroMag = accidentDetected ? 33400 : 420;
        return {
          ...cur,
          accidentDetected,
          accelMag,
          gyroMag,
          status: computeDemoStatus({ ...cur, accidentDetected }),
        };
      }),
    simulateMotionSpike: () => {
      if (!demoMode) return;
      if (spikeTimeoutRef.current) clearTimeout(spikeTimeoutRef.current);
      updateDemoState((cur) => ({
        ...cur,
        accelMag: 31400,
        gyroMag: 19600,
        status: cur.accidentDetected ? cur.status : 'MOTION SPIKE — SUB-THRESHOLD',
      }));
      spikeTimeoutRef.current = setTimeout(() => {
        updateDemoState((cur) => ({
          ...cur,
          accelMag: cur.accidentDetected ? 48600 : 9850,
          gyroMag: cur.accidentDetected ? 33400 : 420,
          status: computeDemoStatus(cur),
        }));
      }, 850);
    },
  };

  const clearEventLog = useCallback(() => {
    setEventLog([]);
  }, []);

  return {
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
    lastUpdatedAt,
    data,
    motionHistory,
    eventLog,
    clearEventLog,
    alcoholThreshold,
    setAlcoholThreshold,
    demoActions,
  };
}
