import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Watch, Moon, Activity, Zap, CheckCircle2, Circle, Plus,
  Calendar as CalendarIcon, Target, Sun, MoonStar, Sparkles,
  Play, Pause, RotateCcw, PenTool, Trash2, ArrowRight,
  AlertTriangle, Heart, TrendingUp, Layers, ChevronRight,
  Sliders, Volume2, VolumeX, Clock, Hand, Layout, Palette,
  Pin, Check, Inbox, Flame, Command, Smartphone, Tablet,
  Cloud, CloudOff, RefreshCw, LogIn, LogOut, Users, KeyRound,
  ExternalLink, CalendarCheck, Pencil, X
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth, signInAnonymously, onAuthStateChanged,
  GoogleAuthProvider, signInWithPopup, signOut
} from 'firebase/auth';
import {
  getFirestore, doc, setDoc, onSnapshot
} from 'firebase/firestore';
import { FIREBASE_CONFIG, APP_ID } from './firebaseConfig';
import {
  fetchTodayGoogleCalendarEvents,
  upsertGoogleCalendarTaskEvent,
  deleteGoogleCalendarEvent
} from './googleCalendar';

const STORAGE_KEY = 'flowstate_os_tablet_v4';
const GCAL_TOKEN_KEY = 'flowstate_gcal_token';

const THEMES = {
  obsidian: {
    name: 'Obsidian OLED',
    bg: 'bg-[#07090e]',
    surface: 'bg-slate-900/75',
    surfaceAlt: 'bg-slate-950/80',
    border: 'border-slate-800/80',
    text: 'text-slate-100',
    textMuted: 'text-slate-400',
    canvasBg: '#090d16',
    gridDot: 'rgba(148,163,184,0.16)',
    isLight: false,
  },
  paper: {
    name: 'Warm Paper (E-Ink)',
    bg: 'bg-[#f4f1ea]',
    surface: 'bg-[#fbf9f5]',
    surfaceAlt: 'bg-[#ede8de]',
    border: 'border-[#dcd5c7]',
    text: 'text-stone-900',
    textMuted: 'text-stone-500',
    canvasBg: '#fcfaf5',
    gridDot: 'rgba(120,113,108,0.22)',
    isLight: true,
  },
  nordic: {
    name: 'Nordic Slate',
    bg: 'bg-[#0f172a]',
    surface: 'bg-[#1e293b]/80',
    surfaceAlt: 'bg-[#0f172a]/70',
    border: 'border-slate-700/70',
    text: 'text-slate-100',
    textMuted: 'text-slate-400',
    canvasBg: '#131c31',
    gridDot: 'rgba(148,163,184,0.18)',
    isLight: false,
  },
  forest: {
    name: 'Midnight Botanical',
    bg: 'bg-[#08120e]',
    surface: 'bg-[#0f211a]/80',
    surfaceAlt: 'bg-[#07100c]/80',
    border: 'border-emerald-950',
    text: 'text-emerald-50',
    textMuted: 'text-emerald-400/70',
    canvasBg: '#0a1712',
    gridDot: 'rgba(52,211,153,0.16)',
    isLight: false,
  },
};

const ACCENTS = {
  indigo: {
    name: 'Indigo',
    bg: 'bg-indigo-600',
    bgSoft: 'bg-indigo-500/15',
    text: 'text-indigo-400',
    textLight: 'text-indigo-700',
    border: 'border-indigo-500/40',
    hex: '#6366f1',
  },
  emerald: {
    name: 'Emerald',
    bg: 'bg-emerald-600',
    bgSoft: 'bg-emerald-500/15',
    text: 'text-emerald-400',
    textLight: 'text-emerald-700',
    border: 'border-emerald-500/40',
    hex: '#10b981',
  },
  amber: {
    name: 'Amber',
    bg: 'bg-amber-600',
    bgSoft: 'bg-amber-500/15',
    text: 'text-amber-400',
    textLight: 'text-amber-700',
    border: 'border-amber-500/40',
    hex: '#f59e0b',
  },
  rose: {
    name: 'Rose',
    bg: 'bg-rose-600',
    bgSoft: 'bg-rose-500/15',
    text: 'text-rose-400',
    textLight: 'text-rose-700',
    border: 'border-rose-500/40',
    hex: '#f43f5e',
  },
};

const WORKSPACE_PRESETS = {
  morning: {
    label: 'Morning Focus',
    modules: {
      inbox: true,
      habits: true,
      goals: true,
      timeblock: true,
      reviews: false,
      analytics: false,
      pomodoro: true,
      scratchpad: true,
    },
  },
  deepwork: {
    label: 'Deep Work',
    modules: {
      inbox: false,
      habits: false,
      goals: true,
      timeblock: false,
      reviews: false,
      analytics: false,
      pomodoro: true,
      scratchpad: true,
    },
  },
  weekly: {
    label: 'Weekly Architect',
    modules: {
      inbox: true,
      habits: false,
      goals: true,
      timeblock: false,
      reviews: true,
      analytics: true,
      pomodoro: false,
      scratchpad: true,
    },
  },
};

const INITIAL_ANNUAL_GOALS = [
  { id: 'y1', title: 'Launch Personal Productivity Tablet App', progress: 45, category: 'Product & Tech' },
  { id: 'y2', title: 'Maintain 85+ Average Sleep & Recovery Score', progress: 78, category: 'Health & Watch 7' },
  { id: 'y3', title: 'Read 24 Deep-Dive Books & Take Structured Notes', progress: 50, category: 'Growth' },
];

const INITIAL_WEEKLY_GOALS = [
  { id: 'w1', title: 'Design tablet split-screen & S-Pen canvas UX', parentId: 'y1', done: true },
  { id: 'w2', title: 'Map Samsung Health Connect API data schema', parentId: 'y1', done: false },
  { id: 'w3', title: '4 consecutive days with >7.5h sleep duration', parentId: 'y2', done: false },
];

const INITIAL_DAILY_TASKS = [
  { id: 'd1', title: 'Build interactive tablet prototype & S-Pen canvas', energy: 'high', duration: '90m', timeSlot: '09:00', done: true, parentId: 'w1', gcalEventId: null },
  { id: 'd2', title: 'Configure Health Connect sleep & HRV permissions', energy: 'high', duration: '60m', timeSlot: '11:00', done: false, parentId: 'w2', gcalEventId: null },
  { id: 'd3', title: 'Organize weekly sprint backlog & inbox zero', energy: 'low', duration: '30m', timeSlot: '15:00', done: false, parentId: 'w2', gcalEventId: null },
];

const INITIAL_HABITS = [
  { id: 'h1', label: 'Morning Hydration + Sunlight', streak: 12, done: true },
  { id: 'h2', label: '90m Deep Work Before Noon', streak: 6, done: true },
  { id: 'h3', label: '8,000+ Steps (Watch 7)', streak: 19, done: false },
  { id: 'h4', label: 'Digital Sunset 45m Pre-Bed', streak: 4, done: false },
];

const INITIAL_INBOX = [
  { id: 'in1', text: 'Test Galaxy Watch 7 stress alert threshold at 68 bpm', createdAt: '10m ago' },
  { id: 'in2', text: 'Add dark OLED e-ink contrast preset for late night reviews', createdAt: '1h ago' },
];

const SLEEP_CORRELATION_DATA = [
  { day: 'M', sleep: 8.1, tasks: 95, hrv: 68 },
  { day: 'T', sleep: 7.6, tasks: 88, hrv: 64 },
  { day: 'W', sleep: 5.8, tasks: 45, hrv: 42 },
  { day: 'T', sleep: 6.2, tasks: 55, hrv: 48 },
  { day: 'F', sleep: 8.4, tasks: 100, hrv: 74 },
  { day: 'S', sleep: 7.9, tasks: 90, hrv: 70 },
  { day: 'S', sleep: 7.4, tasks: 82, hrv: 62 },
];

const TIME_SLOTS = ['07:00', '09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00'];

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const saved = useMemo(() => loadSavedState(), []);

  // Theme & Layout Customization State
  const [themeKey, setThemeKey] = useState(saved?.themeKey || 'obsidian');
  const [accentKey, setAccentKey] = useState(saved?.accentKey || 'indigo');
  const [handedness, setHandedness] = useState(saved?.handedness || 'right');
  const [density, setDensity] = useState(saved?.density || 'comfortable');
  const [activePreset, setActivePreset] = useState(saved?.activePreset || 'morning');
  const [modules, setModules] = useState(saved?.modules || WORKSPACE_PRESETS.morning.modules);
  const [showCustomizer, setShowCustomizer] = useState(false);

  // Mobile vs Tablet Responsive Mode
  const [isNarrowScreen, setIsNarrowScreen] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 900 : false
  );
  const [devicePreview, setDevicePreview] = useState('auto');
  const [mobileTab, setMobileTab] = useState('today');

  // Cloud Sync (Firebase Auth + Firestore)
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('connecting');
  const [syncRoomCode, setSyncRoomCode] = useState(saved?.syncRoomCode || '');
  const [roomInput, setRoomInput] = useState(saved?.syncRoomCode || '');
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [authError, setAuthError] = useState('');
  const isRemoteUpdateRef = useRef(false);
  const dbRef = useRef(null);
  const authRef = useRef(null);

  // Google Calendar Read & Write State
  const [gcalToken, setGcalToken] = useState(() => {
    try { return sessionStorage.getItem(GCAL_TOKEN_KEY) || ''; } catch { return ''; }
  });
  const [gcalEvents, setGcalEvents] = useState([]);
  const [gcalStatus, setGcalStatus] = useState('idle');
  const [gcalMessage, setGcalMessage] = useState('');
  const [autoPushCalendar, setAutoPushCalendar] = useState(saved?.autoPushCalendar ?? true);

  const theme = THEMES[themeKey];
  const accent = ACCENTS[accentKey];

  // Galaxy Watch 7 Biometrics
  const [watchOpen, setWatchOpen] = useState(false);
  const [sleepHours, setSleepHours] = useState(saved?.sleepHours ?? 7.6);
  const [sleepScore, setSleepScore] = useState(saved?.sleepScore ?? 84);
  const [stressLevel, setStressLevel] = useState(saved?.stressLevel ?? 28);
  const [hrv, setHrv] = useState(saved?.hrv ?? 64);

  const energyScore = useMemo(() => {
    const sleepFactor = Math.min(100, Math.round((sleepHours / 8) * 50 + sleepScore * 0.5));
    const calmFactor = Math.max(0, 100 - stressLevel);
    return Math.round(sleepFactor * 0.65 + calmFactor * 0.35);
  }, [sleepHours, sleepScore, stressLevel]);

  const isLowEnergyMode = energyScore < 65;

  // Quick Capture Inbox
  const [inboxItems, setInboxItems] = useState(saved?.inboxItems || INITIAL_INBOX);
  const [newInboxText, setNewInboxText] = useState('');
  const inboxInputRef = useRef(null);

  // Habits (Full Add / Edit / Delete)
  const [habits, setHabits] = useState(saved?.habits || INITIAL_HABITS);
  const [newHabitLabel, setNewHabitLabel] = useState('');
  const [editingHabitId, setEditingHabitId] = useState(null);
  const [editingHabitText, setEditingHabitText] = useState('');
  const [editingHabitStreak, setEditingHabitStreak] = useState(0);

  // Cascading Goals (Full Add / Edit / Delete for Daily, Weekly & Annual)
  const [goalTab, setGoalTab] = useState('daily');
  const [annualGoals, setAnnualGoals] = useState(saved?.annualGoals || INITIAL_ANNUAL_GOALS);
  const [weeklyGoals, setWeeklyGoals] = useState(saved?.weeklyGoals || INITIAL_WEEKLY_GOALS);
  const [dailyTasks, setDailyTasks] = useState(saved?.dailyTasks || INITIAL_DAILY_TASKS);

  // Daily Add & Edit
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskEnergy, setNewTaskEnergy] = useState('high');
  const [newTaskDuration, setNewTaskDuration] = useState('60m');
  const [schedulingTaskId, setSchedulingTaskId] = useState(null);
  const [editingDailyId, setEditingDailyId] = useState(null);
  const [editingDailyText, setEditingDailyText] = useState('');

  // Weekly Add & Edit
  const [newWeeklyTitle, setNewWeeklyTitle] = useState('');
  const [newWeeklyParentId, setNewWeeklyParentId] = useState(
    (saved?.annualGoals || INITIAL_ANNUAL_GOALS)[0]?.id || 'y1'
  );
  const [editingWeeklyId, setEditingWeeklyId] = useState(null);
  const [editingWeeklyText, setEditingWeeklyText] = useState('');
  const [editingWeeklyParentId, setEditingWeeklyParentId] = useState('y1');

  // Annual Add & Edit
  const [newAnnualTitle, setNewAnnualTitle] = useState('');
  const [newAnnualCategory, setNewAnnualCategory] = useState('Personal Growth');
  const [editingAnnualId, setEditingAnnualId] = useState(null);
  const [editingAnnualTitle, setEditingAnnualTitle] = useState('');
  const [editingAnnualCategory, setEditingAnnualCategory] = useState('');
  const [editingAnnualProgress, setEditingAnnualProgress] = useState(0);

  // Guided Reviews
  const [reviewMode, setReviewMode] = useState('morning');
  const [morningPriority, setMorningPriority] = useState(
    saved?.morningPriority || 'Finalize tablet split-screen & S-Pen flow'
  );
  const [gratitudeNote, setGratitudeNote] = useState(
    saved?.gratitudeNote || 'Deep uninterrupted 90-minute focus block this morning'
  );
  const [weeklyWin, setWeeklyWin] = useState(
    saved?.weeklyWin || 'Consistent sleep routine boosted daily output by 35%'
  );
  const [weeklyBottleneck, setWeeklyBottleneck] = useState(
    saved?.weeklyBottleneck || 'Afternoon context switching between apps'
  );
  const [pinnedSketch, setPinnedSketch] = useState(saved?.pinnedSketch || null);
  const [reviewSavedToast, setReviewSavedToast] = useState(false);

  // Pomodoro & Ambient Sound Engine
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [stressAlert, setStressAlert] = useState(false);
  const [soundType, setSoundType] = useState('off');
  const audioCtxRef = useRef(null);
  const soundNodesRef = useRef([]);

  // Multi-Page S-Pen Scratchpad
  const [notePages, setNotePages] = useState(
    saved?.notePages || [
      { id: 'p1', title: 'Daily Scratchpad', dataUrl: null },
      { id: 'p2', title: 'System Architecture', dataUrl: null },
      { id: 'p3', title: 'Weekly Brainstorm', dataUrl: null },
    ]
  );
  const [activePageId, setActivePageId] = useState(saved?.activePageId || 'p1');
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [penColor, setPenColor] = useState('#818cf8');
  const [penSize, setPenSize] = useState(2.5);
  const [canvasBgMode, setCanvasBgMode] = useState(saved?.canvasBgMode || 'dots');
  const [strokeHistory, setStrokeHistory] = useState([]);

  const isMobileLayout =
    devicePreview === 'mobile' || (devicePreview === 'auto' && isNarrowScreen);

  // Listen to screen resize
  useEffect(() => {
    const handleResize = () => setIsNarrowScreen(window.innerWidth < 900);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Initialize Firebase Auth
  useEffect(() => {
    if (FIREBASE_CONFIG.apiKey === 'PASTE_YOUR_API_KEY_HERE') {
      setSyncStatus('unconfigured');
      return;
    }
    try {
      const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
      const auth = getAuth(app);
      const db = getFirestore(app);
      authRef.current = auth;
      dbRef.current = db;

      signInAnonymously(auth).catch(() => {
        setSyncStatus('offline');
      });

      const unsub = onAuthStateChanged(auth, (currentUser) => {
        setUser(currentUser);
        if (!currentUser) setSyncStatus('offline');
      });
      return () => unsub();
    } catch {
      setSyncStatus('offline');
    }
  }, []);

  // READ from Google Calendar whenever gcalToken is available
  const refreshGoogleCalendar = useCallback(async (tokenOverride) => {
    const token = tokenOverride || gcalToken;
    if (!token) return;
    setGcalStatus('syncing');
    setGcalMessage('');
    try {
      const items = await fetchTodayGoogleCalendarEvents(token);
      setGcalEvents(items);
      setGcalStatus('connected');
    } catch (err) {
      if (err.message === 'TOKEN_EXPIRED') {
        setGcalStatus('expired');
        setGcalToken('');
        try { sessionStorage.removeItem(GCAL_TOKEN_KEY); } catch {}
        setGcalMessage('Calendar session expired. Click Connect GCal.');
      } else {
        setGcalStatus('error');
        setGcalMessage(err.message);
      }
    }
  }, [gcalToken]);

  useEffect(() => {
    if (gcalToken) {
      refreshGoogleCalendar(gcalToken);
    }
  }, [gcalToken, refreshGoogleCalendar]);

  // Real-time Firestore Listener (Syncs Tablet <-> Phone automatically)
  useEffect(() => {
    const db = dbRef.current;
    if (!db || !user) return;

    const cleanRoom = syncRoomCode.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    const docRef = cleanRoom
      ? doc(db, 'artifacts', APP_ID, 'public', 'data', 'rooms', cleanRoom)
      : doc(db, 'artifacts', APP_ID, 'users', user.uid, 'workspace', 'state');

    setSyncStatus('syncing');
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          isRemoteUpdateRef.current = true;
          if (data.themeKey) setThemeKey(data.themeKey);
          if (data.accentKey) setAccentKey(data.accentKey);
          if (data.handedness) setHandedness(data.handedness);
          if (data.density) setDensity(data.density);
          if (data.activePreset) setActivePreset(data.activePreset);
          if (data.modules) setModules(data.modules);
          if (typeof data.sleepHours === 'number') setSleepHours(data.sleepHours);
          if (typeof data.sleepScore === 'number') setSleepScore(data.sleepScore);
          if (typeof data.stressLevel === 'number') setStressLevel(data.stressLevel);
          if (typeof data.hrv === 'number') setHrv(data.hrv);
          if (Array.isArray(data.inboxItems)) setInboxItems(data.inboxItems);
          if (Array.isArray(data.habits)) setHabits(data.habits);
          if (Array.isArray(data.annualGoals)) setAnnualGoals(data.annualGoals);
          if (Array.isArray(data.weeklyGoals)) setWeeklyGoals(data.weeklyGoals);
          if (Array.isArray(data.dailyTasks)) setDailyTasks(data.dailyTasks);
          if (typeof data.morningPriority === 'string') setMorningPriority(data.morningPriority);
          if (typeof data.gratitudeNote === 'string') setGratitudeNote(data.gratitudeNote);
          if (typeof data.weeklyWin === 'string') setWeeklyWin(data.weeklyWin);
          if (typeof data.weeklyBottleneck === 'string') setWeeklyBottleneck(data.weeklyBottleneck);
          if (data.pinnedSketch !== undefined) setPinnedSketch(data.pinnedSketch);
          if (Array.isArray(data.notePages)) setNotePages(data.notePages);
          if (data.canvasBgMode) setCanvasBgMode(data.canvasBgMode);
          if (typeof data.autoPushCalendar === 'boolean') setAutoPushCalendar(data.autoPushCalendar);

          setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
          setTimeout(() => {
            isRemoteUpdateRef.current = false;
          }, 120);
        }
        setSyncStatus('synced');
      },
      () => {
        setSyncStatus('offline');
      }
    );

    return () => unsubscribe();
  }, [user, syncRoomCode]);

  // Persist workspace locally + push updates to Firestore
  useEffect(() => {
    const payload = {
      themeKey, accentKey, handedness, density, activePreset, modules,
      sleepHours, sleepScore, stressLevel, hrv,
      inboxItems, habits, annualGoals, weeklyGoals, dailyTasks,
      morningPriority, gratitudeNote, weeklyWin, weeklyBottleneck,
      pinnedSketch, notePages, activePageId, canvasBgMode, syncRoomCode, autoPushCalendar
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {}

    const db = dbRef.current;
    if (!db || !user || isRemoteUpdateRef.current) return;

    const timer = setTimeout(() => {
      const cleanRoom = syncRoomCode.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
      const docRef = cleanRoom
        ? doc(db, 'artifacts', APP_ID, 'public', 'data', 'rooms', cleanRoom)
        : doc(db, 'artifacts', APP_ID, 'users', user.uid, 'workspace', 'state');

      setSyncStatus('syncing');
      setDoc(docRef, { ...payload, updatedAt: Date.now() }, { merge: true })
        .then(() => {
          setSyncStatus('synced');
          setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        })
        .catch(() => setSyncStatus('offline'));
    }, 450);

    return () => clearTimeout(timer);
  }, [
    themeKey, accentKey, handedness, density, activePreset, modules,
    sleepHours, sleepScore, stressLevel, hrv,
    inboxItems, habits, annualGoals, weeklyGoals, dailyTasks,
    morningPriority, gratitudeNote, weeklyWin, weeklyBottleneck,
    pinnedSketch, notePages, activePageId, canvasBgMode, syncRoomCode, autoPushCalendar, user
  ]);

  // Keyboard shortcut 'N' for Quick Capture Inbox
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key.toLowerCase() === 'n' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        inboxInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Pomodoro Countdown
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  // Web Audio API Ambient Sound Generator
  useEffect(() => {
    soundNodesRef.current.forEach((node) => {
      try { node.stop?.(); node.disconnect?.(); } catch {}
    });
    soundNodesRef.current = [];

    if (soundType === 'off') return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') ctx.resume();

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.08;
    masterGain.connect(ctx.destination);
    soundNodesRef.current.push(masterGain);

    if (soundType === 'brown' || soundType === 'rain') {
      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= soundType === 'rain' ? 1.8 : 3.2;
      }
      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = soundType === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = soundType === 'rain' ? 950 : 280;

      whiteNoise.connect(filter);
      filter.connect(masterGain);
      whiteNoise.start(0);
      soundNodesRef.current.push(whiteNoise, filter);
    } else if (soundType === 'binaural') {
      const oscLeft = ctx.createOscillator();
      const oscRight = ctx.createOscillator();
      const merger = ctx.createChannelMerger(2);

      oscLeft.frequency.value = 200;
      oscRight.frequency.value = 240;
      oscLeft.connect(merger, 0, 0);
      oscRight.connect(merger, 0, 1);
      merger.connect(masterGain);

      oscLeft.start();
      oscRight.start();
      soundNodesRef.current.push(oscLeft, oscRight, merger);
    }

    return () => {
      soundNodesRef.current.forEach((node) => {
        try { node.stop?.(); node.disconnect?.(); } catch {}
      });
    };
  }, [soundType]);

  // Load active note page onto S-Pen Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;

    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;
    ctx.scale(ratio, ratio);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const currentPage = notePages.find((p) => p.id === activePageId);
    if (currentPage?.dataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = currentPage.dataUrl;
    } else {
      ctx.clearRect(0, 0, rect.width, rect.height);
    }
    setStrokeHistory([]);
  }, [activePageId, handedness, modules.scratchpad, isMobileLayout, mobileTab]);

  const applyPreset = (key) => {
    setActivePreset(key);
    setModules(WORKSPACE_PRESETS[key].modules);
  };

  const toggleModule = (modKey) => {
    setModules((prev) => ({ ...prev, [modKey]: !prev[modKey] }));
  };

  // Google Sign-In + Google Calendar Read & Write OAuth Scope
  const handleGoogleCalendarConnect = async () => {
    setAuthError('');
    if (!authRef.current) {
      setAuthError('Add your Firebase keys in src/firebaseConfig.js first.');
      return;
    }
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/calendar.events');
      provider.setCustomParameters({ prompt: 'consent' });

      const result = await signInWithPopup(authRef.current, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken || '';

      if (token) {
        setGcalToken(token);
        try { sessionStorage.setItem(GCAL_TOKEN_KEY, token); } catch {}
        await refreshGoogleCalendar(token);
      } else {
        setAuthError('Signed in, but no Calendar access token was returned.');
      }
    } catch (err) {
      setAuthError(err?.message || 'Google Calendar connection requires HTTPS hosting and valid Firebase keys.');
    }
  };

  const handleLogout = async () => {
    if (!authRef.current) return;
    try {
      await signOut(authRef.current);
      setGcalToken('');
      setGcalEvents([]);
      setGcalStatus('idle');
      try { sessionStorage.removeItem(GCAL_TOKEN_KEY); } catch {}
      await signInAnonymously(authRef.current);
    } catch {}
  };

  const applyRoomSync = () => {
    setSyncRoomCode(roomInput.trim());
    setShowSyncModal(false);
  };

  // WRITE: Push a single FlowState task to Google Calendar
  const pushTaskToGoogleCalendar = async (task) => {
    if (!gcalToken) return task;
    try {
      setGcalStatus('syncing');
      const createdOrUpdated = await upsertGoogleCalendarTaskEvent(gcalToken, task);
      await refreshGoogleCalendar(gcalToken);
      return { ...task, gcalEventId: createdOrUpdated.id };
    } catch (err) {
      if (err.message === 'TOKEN_EXPIRED') {
        setGcalStatus('expired');
        setGcalToken('');
      } else {
        setGcalStatus('error');
        setGcalMessage(err.message);
      }
      return task;
    }
  };

  // Inbox Handlers
  const addInboxItem = (e) => {
    e.preventDefault();
    if (!newInboxText.trim()) return;
    setInboxItems([{ id: `in-${Date.now()}`, text: newInboxText.trim(), createdAt: 'Just now' }, ...inboxItems]);
    setNewInboxText('');
  };

  const promoteInboxToToday = async (item) => {
    let newTask = {
      id: `d-${Date.now()}`,
      title: item.text,
      energy: 'low',
      duration: '30m',
      timeSlot: '15:00',
      done: false,
      parentId: weeklyGoals[0]?.id || 'w1',
      gcalEventId: null,
    };
    if (gcalToken && autoPushCalendar) {
      newTask = await pushTaskToGoogleCalendar(newTask);
    }
    setDailyTasks((prev) => [...prev, newTask]);
    setInboxItems((prev) => prev.filter((i) => i.id !== item.id));
  };

  const promoteInboxToWeekly = (item) => {
    setWeeklyGoals([
      ...weeklyGoals,
      { id: `w-${Date.now()}`, title: item.text, parentId: annualGoals[0]?.id || 'y1', done: false },
    ]);
    setInboxItems(inboxItems.filter((i) => i.id !== item.id));
  };

  // ==========================
  // HABITS CRUD (Add / Toggle / Edit / Delete)
  // ==========================
  const addHabit = (e) => {
    e.preventDefault();
    if (!newHabitLabel.trim()) return;
    setHabits([
      ...habits,
      { id: `h-${Date.now()}`, label: newHabitLabel.trim(), streak: 0, done: false },
    ]);
    setNewHabitLabel('');
  };

  const toggleHabit = (id) => {
    setHabits(
      habits.map((h) =>
        h.id === id ? { ...h, done: !h.done, streak: !h.done ? h.streak + 1 : Math.max(0, h.streak - 1) } : h
      )
    );
  };

  const startEditHabit = (e, habit) => {
    e.stopPropagation();
    setEditingHabitId(habit.id);
    setEditingHabitText(habit.label);
    setEditingHabitStreak(habit.streak);
  };

  const saveEditHabit = (e) => {
    e.preventDefault();
    if (!editingHabitText.trim()) return;
    setHabits(
      habits.map((h) =>
        h.id === editingHabitId
          ? { ...h, label: editingHabitText.trim(), streak: Math.max(0, Number(editingHabitStreak) || 0) }
          : h
      )
    );
    setEditingHabitId(null);
  };

  const deleteHabit = (e, id) => {
    e.stopPropagation();
    setHabits(habits.filter((h) => h.id !== id));
    if (editingHabitId === id) setEditingHabitId(null);
  };

  // ==========================
  // DAILY TASKS CRUD
  // ==========================
  const toggleDailyTask = (id) => {
    setDailyTasks(dailyTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const startEditDaily = (task) => {
    setEditingDailyId(task.id);
    setEditingDailyText(task.title);
  };

  const saveEditDaily = async (e) => {
    e.preventDefault();
    if (!editingDailyText.trim()) return;
    const target = dailyTasks.find((t) => t.id === editingDailyId);
    setEditingDailyId(null);
    if (!target) return;

    let updated = { ...target, title: editingDailyText.trim() };
    setDailyTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (gcalToken && updated.gcalEventId) {
      updated = await pushTaskToGoogleCalendar(updated);
      setDailyTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
  };

  const deleteDailyTask = async (task) => {
    if (gcalToken && task.gcalEventId) {
      try {
        await deleteGoogleCalendarEvent(gcalToken, task.gcalEventId);
        await refreshGoogleCalendar(gcalToken);
      } catch {}
    }
    setDailyTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  const addDailyTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    let newTask = {
      id: `d-${Date.now()}`,
      title: newTaskTitle.trim(),
      energy: newTaskEnergy,
      duration: newTaskDuration,
      timeSlot: newTaskEnergy === 'high' ? '09:00' : '15:00',
      done: false,
      parentId: weeklyGoals[0]?.id || 'w1',
      gcalEventId: null,
    };
    setNewTaskTitle('');
    if (gcalToken && autoPushCalendar) {
      newTask = await pushTaskToGoogleCalendar(newTask);
    }
    setDailyTasks((prev) => [...prev, newTask]);
  };

  // ==========================
  // WEEKLY GOALS CRUD (Add / Toggle / Edit / Delete)
  // ==========================
  const addWeeklyGoal = (e) => {
    e.preventDefault();
    if (!newWeeklyTitle.trim()) return;
    setWeeklyGoals([
      ...weeklyGoals,
      {
        id: `w-${Date.now()}`,
        title: newWeeklyTitle.trim(),
        parentId: newWeeklyParentId || annualGoals[0]?.id || 'y1',
        done: false,
      },
    ]);
    setNewWeeklyTitle('');
  };

  const toggleWeeklyGoal = (id) => {
    setWeeklyGoals(weeklyGoals.map((g) => (g.id === id ? { ...g, done: !g.done } : g)));
  };

  const startEditWeekly = (goal) => {
    setEditingWeeklyId(goal.id);
    setEditingWeeklyText(goal.title);
    setEditingWeeklyParentId(goal.parentId || annualGoals[0]?.id || 'y1');
  };

  const saveEditWeekly = (e) => {
    e.preventDefault();
    if (!editingWeeklyText.trim()) return;
    setWeeklyGoals(
      weeklyGoals.map((g) =>
        g.id === editingWeeklyId
          ? { ...g, title: editingWeeklyText.trim(), parentId: editingWeeklyParentId }
          : g
      )
    );
    setEditingWeeklyId(null);
  };

  const deleteWeeklyGoal = (id) => {
    setWeeklyGoals(weeklyGoals.filter((g) => g.id !== id));
    if (editingWeeklyId === id) setEditingWeeklyId(null);
  };

  // ==========================
  // ANNUAL GOALS CRUD (Add / Progress / Edit / Delete)
  // ==========================
  const addAnnualGoal = (e) => {
    e.preventDefault();
    if (!newAnnualTitle.trim()) return;
    const created = {
      id: `y-${Date.now()}`,
      title: newAnnualTitle.trim(),
      category: newAnnualCategory.trim() || 'Core Vision',
      progress: 0,
    };
    setAnnualGoals([...annualGoals, created]);
    setNewAnnualTitle('');
    if (!newWeeklyParentId) setNewWeeklyParentId(created.id);
  };

  const updateAnnualProgress = (id, progressVal) => {
    const clamped = Math.min(100, Math.max(0, Number(progressVal) || 0));
    setAnnualGoals(annualGoals.map((yg) => (yg.id === id ? { ...yg, progress: clamped } : yg)));
  };

  const startEditAnnual = (goal) => {
    setEditingAnnualId(goal.id);
    setEditingAnnualTitle(goal.title);
    setEditingAnnualCategory(goal.category);
    setEditingAnnualProgress(goal.progress);
  };

  const saveEditAnnual = (e) => {
    e.preventDefault();
    if (!editingAnnualTitle.trim()) return;
    setAnnualGoals(
      annualGoals.map((yg) =>
        yg.id === editingAnnualId
          ? {
              ...yg,
              title: editingAnnualTitle.trim(),
              category: editingAnnualCategory.trim() || 'Vision',
              progress: Math.min(100, Math.max(0, Number(editingAnnualProgress) || 0)),
            }
          : yg
      )
    );
    setEditingAnnualId(null);
  };

  const deleteAnnualGoal = (id) => {
    setAnnualGoals(annualGoals.filter((yg) => yg.id !== id));
    if (editingAnnualId === id) setEditingAnnualId(null);
  };

  // WRITE: When user changes time slot, create or update the Google Calendar event
  const assignTimeSlot = async (taskId, slot) => {
    setSchedulingTaskId(null);
    const target = dailyTasks.find((t) => t.id === taskId);
    if (!target) return;

    let updatedTask = { ...target, timeSlot: slot };
    setDailyTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));

    if (gcalToken && autoPushCalendar) {
      updatedTask = await pushTaskToGoogleCalendar(updatedTask);
      setDailyTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));
    }
  };

  const manualPushSingleTask = async (task) => {
    if (!gcalToken) {
      setShowSyncModal(true);
      return;
    }
    const updated = await pushTaskToGoogleCalendar(task);
    setDailyTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
  };

  const triggerStressSpike = () => {
    setStressLevel(79);
    setHrv(36);
    setStressAlert(true);
    setTimerRunning(false);
  };

  const resetStressCalm = () => {
    setStressLevel(24);
    setHrv(68);
    setStressAlert(false);
  };

  // S-Pen Pointer Events + Page Saving
  const saveCurrentPageData = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    setNotePages((prev) => prev.map((p) => (p.id === activePageId ? { ...p, dataUrl } : p)));
  };

  const getCoords = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDraw = (e) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    setStrokeHistory((prev) => [...prev.slice(-10), canvas.toDataURL()]);
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = e.pointerType === 'pen' && e.pressure ? Math.max(1.2, e.pressure * penSize * 2) : penSize;
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    saveCurrentPageData();
  };

  const undoStroke = () => {
    if (strokeHistory.length === 0) return;
    const last = strokeHistory[strokeHistory.length - 1];
    setStrokeHistory((prev) => prev.slice(0, -1));
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, rect.width, rect.height);
      ctx.drawImage(img, 0, 0, rect.width, rect.height);
      saveCurrentPageData();
    };
    img.src = last;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    saveCurrentPageData();
  };

  const addNotePage = () => {
    const nextNum = notePages.length + 1;
    const newId = `p-${Date.now()}`;
    setNotePages([...notePages, { id: newId, title: `Note Page ${nextNum}`, dataUrl: null }]);
    setActivePageId(newId);
  };

  const pinCanvasToReview = () => {
    if (!canvasRef.current) return;
    setPinnedSketch(canvasRef.current.toDataURL('image/png'));
    setModules((prev) => ({ ...prev, reviews: true }));
    if (isMobileLayout) setMobileTab('today');
    setReviewSavedToast(true);
    setTimeout(() => setReviewSavedToast(false), 2500);
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const completedCount = dailyTasks.filter((t) => t.done).length;
  const habitsDoneCount = habits.filter((h) => h.done).length;
  const cardPadding = density === 'compact' ? 'p-4' : 'p-5';
  const gridGap = density === 'compact' ? 'gap-3.5' : 'gap-5';

  // Reusable UI Sections
  const renderInboxSection = () => (
    <section className={`${theme.surface} border ${theme.border} rounded-3xl ${cardPadding} shadow-sm`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Inbox className={`w-4 h-4 ${theme.isLight ? accent.textLight : accent.text}`} />
          <h2 className="text-sm font-semibold">Quick Capture Inbox</h2>
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${accent.bgSoft} ${theme.isLight ? accent.textLight : accent.text}`}>
            {inboxItems.length}
          </span>
        </div>
        {!isMobileLayout && (
          <span className={`text-[11px] flex items-center gap-1 ${theme.textMuted}`}>
            <Command className="w-3 h-3" /> Press <kbd className="px-1.5 py-0.5 rounded border border-slate-700/60 text-[10px]">N</kbd>
          </span>
        )}
      </div>

      <form onSubmit={addInboxItem} className="flex gap-2 mb-3">
        <input
          ref={inboxInputRef}
          type="text"
          value={newInboxText}
          onChange={(e) => setNewInboxText(e.target.value)}
          placeholder="Dump any thought, task, or reminder before it slips..."
          className={`flex-1 ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3.5 py-2 text-xs focus:outline-none`}
        />
        <button type="submit" className={`${accent.bg} text-white px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1 cursor-pointer`}>
          <Plus className="w-3.5 h-3.5" /> Capture
        </button>
      </form>

      {inboxItems.length > 0 && (
        <div className="space-y-1.5">
          {inboxItems.map((item) => (
            <div key={item.id} className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border ${theme.border} ${theme.surfaceAlt}`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                <span className="text-xs truncate">{item.text}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => promoteInboxToToday(item)}
                  className={`text-[10px] px-2 py-1 rounded-lg border ${theme.border} hover:border-indigo-500/50 cursor-pointer font-medium`}
                >
                  → Today
                </button>
                <button
                  onClick={() => promoteInboxToWeekly(item)}
                  className={`text-[10px] px-2 py-1 rounded-lg border ${theme.border} hover:border-emerald-500/50 cursor-pointer font-medium`}
                >
                  → Sprint
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  const renderHabitsSection = () => (
    <section className={`${theme.surface} border ${theme.border} rounded-3xl ${cardPadding} shadow-sm`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-orange-400" />
          <h2 className="text-sm font-semibold">Daily Non-Negotiables</h2>
        </div>
        <span className={`text-xs ${theme.textMuted}`}>{habitsDoneCount}/{habits.length} completed</span>
      </div>

      <div className={`grid ${isMobileLayout ? 'grid-cols-1' : 'grid-cols-2'} gap-2.5 mb-3`}>
        {habits.map((h) =>
          editingHabitId === h.id ? (
            <form
              key={h.id}
              onSubmit={saveEditHabit}
              className={`flex items-center gap-1.5 p-2.5 rounded-2xl border ${accent.border} ${theme.surfaceAlt}`}
            >
              <input
                type="text"
                value={editingHabitText}
                onChange={(e) => setEditingHabitText(e.target.value)}
                className={`flex-1 min-w-0 ${theme.bg} border ${theme.border} rounded-lg px-2 py-1 text-xs focus:outline-none`}
                autoFocus
              />
              <input
                type="number"
                min="0"
                value={editingHabitStreak}
                onChange={(e) => setEditingHabitStreak(e.target.value)}
                className={`w-12 ${theme.bg} border ${theme.border} rounded-lg px-1.5 py-1 text-xs text-center`}
                title="Streak days"
              />
              <button type="submit" className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer" title="Save">
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingHabitId(null)}
                className={`p-1.5 rounded-lg ${theme.surface} ${theme.textMuted} cursor-pointer`}
                title="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <div
              key={h.id}
              onClick={() => toggleHabit(h.id)}
              className={`group flex items-center justify-between p-3 rounded-2xl border text-left transition cursor-pointer ${
                h.done ? 'border-emerald-500/40 bg-emerald-500/10' : `${theme.surfaceAlt} ${theme.border}`
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {h.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className={`w-4 h-4 ${theme.textMuted} shrink-0`} />
                )}
                <span className={`text-xs font-medium truncate ${h.done ? 'line-through opacity-75' : ''}`}>
                  {h.label}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0 ml-2">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-400">
                  {h.streak}d 🔥
                </span>
                <button
                  type="button"
                  onClick={(e) => startEditHabit(e, h)}
                  className={`p-1 rounded-lg ${theme.textMuted} hover:text-indigo-400 cursor-pointer`}
                  title="Edit habit"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => deleteHabit(e, h.id)}
                  className="p-1 rounded-lg text-rose-400/70 hover:text-rose-400 cursor-pointer"
                  title="Delete habit"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          )
        )}
      </div>

      {/* Add New Habit Form */}
      <form onSubmit={addHabit} className="flex gap-2">
        <input
          type="text"
          value={newHabitLabel}
          onChange={(e) => setNewHabitLabel(e.target.value)}
          placeholder="Add new daily habit (e.g. 20m Reading, Cold Shower)..."
          className={`flex-1 ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3 py-1.5 text-xs focus:outline-none`}
        />
        <button
          type="submit"
          className={`${accent.bg} text-white px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0`}
        >
          <Plus className="w-3.5 h-3.5" /> Add Habit
        </button>
      </form>
    </section>
  );

  const renderGoalsSection = () => (
    <section className={`${theme.surface} border ${theme.border} rounded-3xl ${cardPadding} shadow-sm`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Target className={`w-4 h-4 ${theme.isLight ? accent.textLight : accent.text}`} />
          <h2 className="text-base font-semibold">Cascading Goal Pyramid</h2>
        </div>
        <div className={`flex ${theme.surfaceAlt} p-1 rounded-xl border ${theme.border}`}>
          {[
            { id: 'daily', label: 'Daily Focus' },
            { id: 'weekly', label: 'Weekly Sprint' },
            { id: 'annual', label: 'Annual Vision' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setGoalTab(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                goalTab === tab.id ? `${accent.bg} text-white` : `${theme.textMuted}`
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: DAILY FOCUS */}
      {goalTab === 'daily' && (
        <div className="space-y-3">
          <div className={`flex items-center justify-between text-xs ${theme.textMuted} pb-1`}>
            <span>Synced across Tablet, Phone & Google Calendar</span>
            <span>{completedCount} / {dailyTasks.length} Done</span>
          </div>

          {dailyTasks.map((task) => {
            const shouldDefer = isLowEnergyMode && task.energy === 'high' && !task.done;
            return (
              <div
                key={task.id}
                className={`flex flex-col gap-2 p-3.5 rounded-2xl border transition ${
                  task.done
                    ? `${theme.surfaceAlt} ${theme.border} opacity-60`
                    : shouldDefer
                    ? 'bg-amber-950/15 border-amber-500/40'
                    : `${theme.surfaceAlt} ${theme.border}`
                }`}
              >
                {editingDailyId === task.id ? (
                  <form onSubmit={saveEditDaily} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editingDailyText}
                      onChange={(e) => setEditingDailyText(e.target.value)}
                      className={`flex-1 ${theme.bg} border ${theme.border} rounded-xl px-3 py-1.5 text-sm focus:outline-none`}
                      autoFocus
                    />
                    <button type="submit" className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDailyId(null)}
                      className={`px-2.5 py-1.5 rounded-xl border ${theme.border} text-xs ${theme.textMuted} cursor-pointer`}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => toggleDailyTask(task.id)}
                      className="flex items-center gap-3 text-left flex-1 cursor-pointer min-w-0"
                    >
                      {task.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className={`w-5 h-5 ${theme.textMuted} shrink-0`} />
                      )}
                      <div className="min-w-0">
                        <p className={`text-sm font-medium truncate ${task.done ? 'line-through opacity-70' : ''}`}>
                          {task.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                              task.energy === 'high'
                                ? 'bg-purple-500/15 text-purple-400'
                                : 'bg-sky-500/15 text-sky-400'
                            }`}
                          >
                            {task.energy === 'high' ? 'High Focus' : 'Light Task'}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border ${theme.border} ${theme.textMuted}`}>
                            ⏱ {task.duration} • {task.timeSlot}
                          </span>
                          {task.gcalEventId && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center gap-1">
                              <CalendarCheck className="w-3 h-3" /> In GCal
                            </span>
                          )}
                          {shouldDefer && (
                            <span className="text-[10px] text-amber-400 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> Low Energy: defer?
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => startEditDaily(task)}
                        className={`p-1.5 rounded-xl border ${theme.border} ${theme.textMuted} hover:text-indigo-400 cursor-pointer`}
                        title="Edit task"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => manualPushSingleTask(task)}
                        className={`p-1.5 rounded-xl border ${theme.border} ${task.gcalEventId ? 'text-emerald-400' : theme.textMuted} cursor-pointer`}
                        title={task.gcalEventId ? 'Update in Google Calendar' : 'Push to Google Calendar'}
                      >
                        <CalendarIcon className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setSchedulingTaskId(schedulingTaskId === task.id ? null : task.id)}
                        className={`text-[11px] px-2 py-1.5 rounded-xl border ${theme.border} ${theme.textMuted} cursor-pointer`}
                      >
                        Schedule
                      </button>
                      <button
                        onClick={() => deleteDailyTask(task)}
                        className={`p-1.5 rounded-xl border ${theme.border} text-rose-400/80 hover:text-rose-400 cursor-pointer`}
                        title="Delete task"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {schedulingTaskId === task.id && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/60">
                    <span className={`text-[11px] mr-1 ${theme.textMuted}`}>
                      {gcalToken ? 'Schedule & sync to Google Calendar:' : 'Assign time slot:'}
                    </span>
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        onClick={() => assignTimeSlot(task.id, slot)}
                        className={`text-[11px] px-2 py-0.5 rounded-lg cursor-pointer ${
                          task.timeSlot === slot ? `${accent.bg} text-white` : `${theme.surface} border ${theme.border}`
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <form onSubmit={addDailyTask} className="flex flex-wrap gap-2 pt-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add priority task..."
              className={`flex-1 min-w-[160px] ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3.5 py-2 text-sm focus:outline-none`}
            />
            <select
              value={newTaskDuration}
              onChange={(e) => setNewTaskDuration(e.target.value)}
              className={`${theme.surfaceAlt} border ${theme.border} rounded-xl px-2.5 py-2 text-xs`}
            >
              <option value="30m">30m</option>
              <option value="60m">60m</option>
              <option value="90m">90m</option>
              <option value="2h">2h</option>
            </select>
            <select
              value={newTaskEnergy}
              onChange={(e) => setNewTaskEnergy(e.target.value)}
              className={`${theme.surfaceAlt} border ${theme.border} rounded-xl px-2.5 py-2 text-xs`}
            >
              <option value="high">High Energy</option>
              <option value="low">Light Energy</option>
            </select>
            <button
              type="submit"
              className={`${accent.bg} text-white px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1 cursor-pointer`}
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: WEEKLY SPRINT (Full Add / Edit / Delete) */}
      {goalTab === 'weekly' && (
        <div className="space-y-3">
          <div className={`flex items-center justify-between text-xs ${theme.textMuted}`}>
            <span>Weekly milestones linked to your Annual Vision</span>
            <span>{weeklyGoals.filter((g) => g.done).length} / {weeklyGoals.length} Done</span>
          </div>

          <div className="space-y-2.5">
            {weeklyGoals.map((g) => {
              const parentAnnual = annualGoals.find((yg) => yg.id === g.parentId);
              return (
                <div
                  key={g.id}
                  className={`p-3.5 rounded-2xl border ${theme.border} ${theme.surfaceAlt}`}
                >
                  {editingWeeklyId === g.id ? (
                    <form onSubmit={saveEditWeekly} className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editingWeeklyText}
                        onChange={(e) => setEditingWeeklyText(e.target.value)}
                        className={`flex-1 min-w-[160px] ${theme.bg} border ${theme.border} rounded-xl px-3 py-1.5 text-sm focus:outline-none`}
                        autoFocus
                      />
                      {annualGoals.length > 0 && (
                        <select
                          value={editingWeeklyParentId}
                          onChange={(e) => setEditingWeeklyParentId(e.target.value)}
                          className={`${theme.bg} border ${theme.border} rounded-xl px-2.5 py-1.5 text-xs max-w-[180px]`}
                        >
                          {annualGoals.map((yg) => (
                            <option key={yg.id} value={yg.id}>
                              → {yg.title}
                            </option>
                          ))}
                        </select>
                      )}
                      <button type="submit" className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingWeeklyId(null)}
                        className={`px-2.5 py-1.5 rounded-xl border ${theme.border} text-xs ${theme.textMuted} cursor-pointer`}
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => toggleWeeklyGoal(g.id)}
                        className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        {g.done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className={`w-5 h-5 ${theme.textMuted} shrink-0`} />
                        )}
                        <div className="min-w-0">
                          <p className={`text-sm font-medium truncate ${g.done ? 'line-through opacity-60' : ''}`}>
                            {g.title}
                          </p>
                          <span className={`text-[11px] block truncate ${theme.isLight ? accent.textLight : accent.text}`}>
                            → {parentAnnual ? parentAnnual.title : 'Annual Goal'}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => startEditWeekly(g)}
                          className={`p-1.5 rounded-xl border ${theme.border} ${theme.textMuted} hover:text-indigo-400 cursor-pointer`}
                          title="Edit weekly goal"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteWeeklyGoal(g.id)}
                          className={`p-1.5 rounded-xl border ${theme.border} text-rose-400/80 hover:text-rose-400 cursor-pointer`}
                          title="Delete weekly goal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Weekly Goal Form */}
          <form onSubmit={addWeeklyGoal} className="flex flex-wrap gap-2 pt-2">
            <input
              type="text"
              value={newWeeklyTitle}
              onChange={(e) => setNewWeeklyTitle(e.target.value)}
              placeholder="Add weekly sprint deliverable..."
              className={`flex-1 min-w-[160px] ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3.5 py-2 text-sm focus:outline-none`}
            />
            {annualGoals.length > 0 && (
              <select
                value={newWeeklyParentId}
                onChange={(e) => setNewWeeklyParentId(e.target.value)}
                className={`${theme.surfaceAlt} border ${theme.border} rounded-xl px-2.5 py-2 text-xs max-w-[190px]`}
              >
                {annualGoals.map((yg) => (
                  <option key={yg.id} value={yg.id}>
                    Link: {yg.title}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              className={`${accent.bg} text-white px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1 cursor-pointer`}
            >
              <Plus className="w-4 h-4" /> Add Sprint Goal
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: ANNUAL VISION (Full Add / Progress Slider / Edit / Delete) */}
      {goalTab === 'annual' && (
        <div className="space-y-3">
          <div className={`flex items-center justify-between text-xs ${theme.textMuted}`}>
            <span>Your North Star milestones for the year</span>
            <span>{annualGoals.length} Active Goals</span>
          </div>

          <div className="space-y-3">
            {annualGoals.map((yg) => (
              <div key={yg.id} className={`p-3.5 rounded-2xl border ${theme.border} ${theme.surfaceAlt}`}>
                {editingAnnualId === yg.id ? (
                  <form onSubmit={saveEditAnnual} className="space-y-2.5">
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={editingAnnualTitle}
                        onChange={(e) => setEditingAnnualTitle(e.target.value)}
                        placeholder="Annual goal title..."
                        className={`flex-1 min-w-[180px] ${theme.bg} border ${theme.border} rounded-xl px-3 py-1.5 text-sm focus:outline-none`}
                        autoFocus
                      />
                      <input
                        type="text"
                        value={editingAnnualCategory}
                        onChange={(e) => setEditingAnnualCategory(e.target.value)}
                        placeholder="Category (e.g. Health, Career)"
                        className={`w-40 ${theme.bg} border ${theme.border} rounded-xl px-3 py-1.5 text-xs focus:outline-none`}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-1">
                        <span className={`text-xs ${theme.textMuted}`}>Progress: {editingAnnualProgress}%</span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={editingAnnualProgress}
                          onChange={(e) => setEditingAnnualProgress(Number(e.target.value))}
                          className="flex-1 accent-indigo-500 cursor-pointer"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button type="submit" className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAnnualId(null)}
                          className={`px-2.5 py-1.5 rounded-xl border ${theme.border} text-xs ${theme.textMuted} cursor-pointer`}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <div className="min-w-0">
                        <span className="text-sm font-medium block">{yg.title}</span>
                        <span className={`text-[10px] ${theme.textMuted}`}>{yg.category}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-xs font-bold mr-1 ${theme.isLight ? accent.textLight : accent.text}`}>
                          {yg.progress}%
                        </span>
                        <button
                          onClick={() => startEditAnnual(yg)}
                          className={`p-1.5 rounded-xl border ${theme.border} ${theme.textMuted} hover:text-indigo-400 cursor-pointer`}
                          title="Edit annual goal"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteAnnualGoal(yg.id)}
                          className={`p-1.5 rounded-xl border ${theme.border} text-rose-400/80 hover:text-rose-400 cursor-pointer`}
                          title="Delete annual goal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Interactive Progress Slider */}
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={yg.progress}
                        onChange={(e) => updateAnnualProgress(yg.id, e.target.value)}
                        className="flex-1 h-2 accent-indigo-500 cursor-pointer"
                        title="Drag to update annual progress"
                      />
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          {/* Add Annual Goal Form */}
          <form onSubmit={addAnnualGoal} className="flex flex-wrap gap-2 pt-2">
            <input
              type="text"
              value={newAnnualTitle}
              onChange={(e) => setNewAnnualTitle(e.target.value)}
              placeholder="Add new annual goal..."
              className={`flex-1 min-w-[160px] ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3.5 py-2 text-sm focus:outline-none`}
            />
            <input
              type="text"
              value={newAnnualCategory}
              onChange={(e) => setNewAnnualCategory(e.target.value)}
              placeholder="Category..."
              className={`w-36 ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3 py-2 text-xs focus:outline-none`}
            />
            <button
              type="submit"
              className={`${accent.bg} text-white px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1 cursor-pointer`}
            >
              <Plus className="w-4 h-4" /> Add Annual Goal
            </button>
          </form>
        </div>
      )}
    </section>
  );

  const renderTimeBlockSection = () => {
    const externalEvents = gcalEvents.filter((ev) => !ev.isFlowStateBlock);

    return (
      <section className={`${theme.surface} border ${theme.border} rounded-3xl ${cardPadding} shadow-sm`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Clock className={`w-4 h-4 ${theme.isLight ? accent.textLight : accent.text}`} />
            <h2 className="text-base font-semibold">Biorhythm Time-Blocking</h2>
          </div>

          <div className="flex items-center gap-2">
            {gcalToken ? (
              <button
                onClick={() => refreshGoogleCalendar()}
                className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${gcalStatus === 'syncing' ? 'animate-spin' : ''}`} />
                GCal Live ({externalEvents.length} events)
              </button>
            ) : (
              <button
                onClick={handleGoogleCalendarConnect}
                className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full ${accent.bgSoft} ${theme.isLight ? accent.textLight : accent.text} border ${accent.border} cursor-pointer`}
              >
                <CalendarIcon className="w-3 h-3" /> Connect Google Calendar
              </button>
            )}
          </div>
        </div>

        {/* Live Google Calendar Events Banner (READ) */}
        {externalEvents.length > 0 && (
          <div className={`mb-3 p-3 rounded-2xl border ${theme.border} ${theme.surfaceAlt} space-y-1.5`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-sky-400 flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5" /> Today&apos;s Google Calendar Commitments
              </span>
              <span className={`text-[10px] ${theme.textMuted}`}>Read-synced</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {externalEvents.map((ev) => (
                <a
                  key={ev.id}
                  href={ev.htmlLink || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30 flex items-center gap-1.5 hover:bg-sky-500/25 transition"
                >
                  <span className="font-mono font-semibold">{ev.hourStr}</span>
                  <span>{ev.summary}</span>
                  <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          {TIME_SLOTS.map((slot) => {
            const slotHourPrefix = slot.slice(0, 2);
            const slotTasks = dailyTasks.filter((t) => t.timeSlot === slot);
            const slotGcalEvents = externalEvents.filter((ev) =>
              ev.hourStr.startsWith(slotHourPrefix)
            );
            const isPeak = slot === '09:00' || slot === '11:00';
            const isDip = slot === '15:00';

            return (
              <div key={slot} className={`flex items-center gap-3 p-2.5 rounded-xl border ${theme.border} ${theme.surfaceAlt}`}>
                <span className={`text-xs font-mono font-semibold w-12 ${theme.textMuted}`}>{slot}</span>
                <div className="flex-1 flex flex-wrap items-center gap-2">
                  {slotGcalEvents.map((ev) => (
                    <span
                      key={ev.id}
                      className="text-xs px-2.5 py-1 rounded-lg font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 flex items-center gap-1"
                    >
                      📅 {ev.hourStr} {ev.summary}
                    </span>
                  ))}

                  {slotTasks.map((t) => (
                    <span
                      key={t.id}
                      className={`text-xs px-3 py-1 rounded-lg font-medium ${accent.bgSoft} ${theme.isLight ? accent.textLight : accent.text} border ${accent.border} flex items-center gap-1.5`}
                    >
                      <span>{t.title} ({t.duration})</span>
                      {t.gcalEventId && <CalendarCheck className="w-3 h-3 text-emerald-400" />}
                    </span>
                  ))}

                  {slotTasks.length === 0 && slotGcalEvents.length === 0 && (
                    <span className={`text-xs italic ${theme.textMuted}`}>
                      {isPeak
                        ? '⚡ Peak Cognitive Window (Ideal for Deep Work)'
                        : isDip
                        ? '🌤️ Afternoon Dip (Admin / Light Tasks)'
                        : 'Open Focus Block'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const renderAnalyticsSection = () => (
    <section className={`${theme.surface} border ${theme.border} rounded-3xl ${cardPadding} shadow-sm`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <h2 className="text-base font-semibold">Sleep vs. Output Analytics</h2>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">
          +38% Output when Sleep &gt; 7.5h
        </span>
      </div>
      <div className="grid grid-cols-7 gap-2.5 items-end h-32 pt-4 px-2">
        {SLEEP_CORRELATION_DATA.map((d, idx) => (
          <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
            <span className={`text-[10px] ${theme.textMuted}`}>{d.tasks}%</span>
            <div className="w-full flex items-end justify-center gap-1 h-20">
              <div className="w-2.5 bg-indigo-500 rounded-t-md" style={{ height: `${(d.sleep / 9) * 100}%` }} title={`Sleep: ${d.sleep}h`} />
              <div className="w-2.5 bg-emerald-400 rounded-t-md" style={{ height: `${d.tasks}%` }} title={`Completion: ${d.tasks}%`} />
            </div>
            <span className={`text-xs font-semibold ${theme.textMuted}`}>{d.day}</span>
          </div>
        ))}
      </div>
    </section>
  );

  const renderReviewsSection = () => (
    <section className={`${theme.surface} border ${theme.border} rounded-3xl ${cardPadding} shadow-sm`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <h2 className="text-base font-semibold">Guided Reflection & Reviews</h2>
        </div>
        <div className={`flex ${theme.surfaceAlt} p-1 rounded-xl border ${theme.border}`}>
          {[
            { id: 'morning', label: 'Morning' },
            { id: 'evening', label: 'Evening' },
            { id: 'weekly', label: 'Weekly' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setReviewMode(m.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                reviewMode === m.id ? 'bg-amber-500 text-slate-950 font-semibold' : `${theme.textMuted}`
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {reviewMode === 'morning' && (
        <div className="space-y-3">
          <div className={`p-3.5 rounded-2xl border ${theme.border} ${theme.surfaceAlt}`}>
            <p className={`text-xs ${theme.textMuted} mb-1`}>Watch 7 Morning Readiness Brief</p>
            <p className="text-sm">
              You slept <strong className="text-indigo-400">{sleepHours}h</strong> (Score {sleepScore}) with HRV at{' '}
              <strong className="text-emerald-400">{hrv} ms</strong>.{' '}
              {isLowEnergyMode
                ? 'Recovery is low—focus on 1 core milestone and defer non-urgent work.'
                : 'Prime cognitive readiness—tackle your highest-leverage task before noon.'}
            </p>
          </div>
          <div>
            <label className={`text-xs ${theme.textMuted} block mb-1.5`}>#1 Non-Negotiable Win Today</label>
            <input
              type="text"
              value={morningPriority}
              onChange={(e) => setMorningPriority(e.target.value)}
              className={`w-full ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3.5 py-2.5 text-sm focus:outline-none`}
            />
          </div>
        </div>
      )}

      {reviewMode === 'evening' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className={`p-3.5 rounded-2xl border ${theme.border} ${theme.surfaceAlt}`}>
              <span className={`text-xs ${theme.textMuted}`}>Completed Today</span>
              <p className="text-2xl font-bold text-emerald-400 mt-0.5">{completedCount} / {dailyTasks.length}</p>
            </div>
            <div className={`p-3.5 rounded-2xl border ${theme.border} ${theme.surfaceAlt}`}>
              <span className={`text-xs ${theme.textMuted}`}>Avg Stress Load</span>
              <p className="text-2xl font-bold text-indigo-400 mt-0.5">{stressLevel}%</p>
            </div>
          </div>
          <div>
            <label className={`text-xs ${theme.textMuted} block mb-1.5`}>Gratitude & Daily Highlight</label>
            <input
              type="text"
              value={gratitudeNote}
              onChange={(e) => setGratitudeNote(e.target.value)}
              className={`w-full ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3.5 py-2.5 text-sm focus:outline-none`}
            />
          </div>
        </div>
      )}

      {reviewMode === 'weekly' && (
        <div className="space-y-3">
          <div>
            <label className={`text-xs ${theme.textMuted} block mb-1`}>Biggest Win This Week</label>
            <input
              type="text"
              value={weeklyWin}
              onChange={(e) => setWeeklyWin(e.target.value)}
              className={`w-full ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3.5 py-2 text-sm focus:outline-none`}
            />
          </div>
          <div>
            <label className={`text-xs ${theme.textMuted} block mb-1`}>Primary Bottleneck to Eliminate</label>
            <input
              type="text"
              value={weeklyBottleneck}
              onChange={(e) => setWeeklyBottleneck(e.target.value)}
              className={`w-full ${theme.surfaceAlt} border ${theme.border} rounded-xl px-3.5 py-2 text-sm focus:outline-none`}
            />
          </div>
        </div>
      )}

      {pinnedSketch && (
        <div className={`mt-3 p-2.5 rounded-2xl border ${theme.border} ${theme.surfaceAlt}`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className={`text-[11px] font-medium flex items-center gap-1 ${theme.textMuted}`}>
              <Pin className="w-3 h-3 text-indigo-400" /> Pinned S-Pen Sketch
            </span>
            <button onClick={() => setPinnedSketch(null)} className="text-[11px] text-rose-400 cursor-pointer">
              Remove
            </button>
          </div>
          <img src={pinnedSketch} alt="Pinned S-Pen Note" className="h-24 w-full object-contain rounded-lg bg-slate-950/30" />
        </div>
      )}
    </section>
  );

  const renderPomodoroSection = () => (
    <section
      className={`rounded-3xl ${cardPadding} border transition-all ${
        stressAlert ? 'bg-rose-950/30 border-rose-500/50' : `${theme.surface} ${theme.border}`
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className={`text-xs font-semibold uppercase tracking-wider ${theme.textMuted}`}>
          Bio-Adaptive Focus & Sound
        </span>
        <button
          onClick={stressAlert ? resetStressCalm : triggerStressSpike}
          className={`text-[11px] px-2.5 py-1 rounded-full font-medium cursor-pointer ${
            stressAlert ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
          }`}
        >
          {stressAlert ? 'Restore Calm' : 'Simulate Stress Spike'}
        </button>
      </div>

      {stressAlert ? (
        <div className="py-3 text-center space-y-2.5">
          <Heart className="w-7 h-7 text-rose-400 mx-auto animate-pulse" />
          <h3 className="text-sm font-semibold">Watch 7 Detected Elevated Stress ({stressLevel}/100)</h3>
          <p className={`text-xs ${theme.textMuted}`}>
            Session auto-paused. Take a 2-minute box breathing break (4s inhale • 4s hold • 6s exhale).
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-3xl font-bold tracking-tight font-mono">{formatTime(secondsLeft)}</div>
              <p className={`text-xs ${theme.textMuted} mt-0.5`}>25m Deep Focus Block</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTimerRunning(!timerRunning)}
                className={`p-3 rounded-2xl ${accent.bg} text-white cursor-pointer`}
              >
                {timerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </button>
              <button
                onClick={() => { setTimerRunning(false); setSecondsLeft(25 * 60); }}
                className={`p-3 rounded-2xl ${theme.surfaceAlt} border ${theme.border} cursor-pointer`}
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pt-2 border-t border-slate-800/50">
            {soundType === 'off' ? <VolumeX className={`w-4 h-4 ${theme.textMuted}`} /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            <span className={`text-[11px] mr-1 ${theme.textMuted}`}>Sound:</span>
            {[
              { id: 'off', label: 'Off' },
              { id: 'brown', label: 'Brown Noise' },
              { id: 'binaural', label: '40Hz Focus' },
              { id: 'rain', label: 'Soft Rain' },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setSoundType(s.id)}
                className={`text-[11px] px-2.5 py-1 rounded-lg cursor-pointer ${
                  soundType === s.id ? `${accent.bg} text-white` : `${theme.surfaceAlt} ${theme.textMuted}`
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  const renderScratchpadSection = () => (
    <section className={`flex-1 flex flex-col ${theme.surface} border ${theme.border} rounded-3xl ${cardPadding} ${isMobileLayout ? 'min-h-[420px]' : 'min-h-[390px]'}`}>
      <div className="flex items-center gap-1.5 mb-2.5 overflow-x-auto pb-1">
        {notePages.map((page) => (
          <button
            key={page.id}
            onClick={() => setActivePageId(page.id)}
            className={`text-[11px] px-2.5 py-1 rounded-lg font-medium whitespace-nowrap cursor-pointer transition ${
              activePageId === page.id
                ? `${accent.bg} text-white`
                : `${theme.surfaceAlt} ${theme.textMuted} border ${theme.border}`
            }`}
          >
            {page.title}
          </button>
        ))}
        <button
          onClick={addNotePage}
          className={`text-[11px] px-2 py-1 rounded-lg border ${theme.border} ${theme.textMuted} cursor-pointer`}
          title="New Note Page"
        >
          + Page
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <PenTool className={`w-4 h-4 ${theme.isLight ? accent.textLight : accent.text}`} />
          <h2 className="text-sm font-semibold">S-Pen Notebook</h2>
        </div>

        <div className="flex items-center gap-1.5">
          {['#818cf8', '#34d399', '#fbbf24', '#f87171', theme.isLight ? '#1c1917' : '#f8fafc'].map((color) => (
            <button
              key={color}
              onClick={() => setPenColor(color)}
              className={`w-4 h-4 rounded-full border cursor-pointer ${
                penColor === color ? 'ring-2 ring-offset-1 ring-indigo-500 scale-110' : 'border-slate-500/40'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
          <select
            value={penSize}
            onChange={(e) => setPenSize(Number(e.target.value))}
            className={`ml-1 text-[10px] ${theme.surfaceAlt} border ${theme.border} rounded-lg px-1.5 py-0.5`}
          >
            <option value={1.5}>Fine</option>
            <option value={2.5}>Medium</option>
            <option value={4.5}>Marker</option>
          </select>
          <select
            value={canvasBgMode}
            onChange={(e) => setCanvasBgMode(e.target.value)}
            className={`text-[10px] ${theme.surfaceAlt} border ${theme.border} rounded-lg px-1.5 py-0.5`}
          >
            <option value="dots">Dots</option>
            <option value="lines">Lines</option>
            <option value="blank">Blank</option>
          </select>
          <button
            onClick={undoStroke}
            disabled={strokeHistory.length === 0}
            className={`p-1.5 rounded-lg ${theme.surfaceAlt} ${theme.textMuted} disabled:opacity-30 cursor-pointer`}
            title="Undo"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={pinCanvasToReview}
            className={`p-1.5 rounded-lg ${accent.bgSoft} ${theme.isLight ? accent.textLight : accent.text} cursor-pointer`}
            title="Pin Sketch to Review"
          >
            {reviewSavedToast ? <Check className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={clearCanvas}
            className={`p-1.5 rounded-lg ${theme.surfaceAlt} text-rose-400 cursor-pointer`}
            title="Clear Page"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div
        className={`relative flex-1 rounded-2xl border ${theme.border} overflow-hidden touch-none`}
        style={{
          backgroundColor: theme.canvasBg,
          backgroundImage:
            canvasBgMode === 'dots'
              ? `radial-gradient(${theme.gridDot} 1px, transparent 1px)`
              : canvasBgMode === 'lines'
              ? `linear-gradient(to bottom, ${theme.gridDot} 1px, transparent 1px)`
              : 'none',
          backgroundSize: canvasBgMode === 'dots' ? '18px 18px' : '100% 28px',
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={startDraw}
          onPointerMove={draw}
          onPointerUp={endDraw}
          onPointerLeave={endDraw}
          className="w-full h-full cursor-crosshair block"
        />
        <span className={`absolute bottom-2.5 right-3 text-[10px] ${theme.textMuted} pointer-events-none select-none`}>
          Pressure-sensitive S-Pen & Touch • Syncs across devices
        </span>
      </div>
    </section>
  );

  const renderWatchSimulatorPanel = () => (
    <div className={`${theme.surface} border ${theme.border} rounded-3xl p-4 shadow-xl`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Watch className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="text-sm font-semibold">Samsung Galaxy Watch 7 — Health Connect</h3>
            <p className={`text-xs ${theme.textMuted}`}>Simulate biometric telemetry to adapt daily workload</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setSleepHours(5.4); setSleepScore(58); setStressLevel(74); setHrv(38); }}
            className="text-xs px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 cursor-pointer"
          >
            Poor Sleep (5.4h)
          </button>
          <button
            onClick={() => { setSleepHours(8.1); setSleepScore(91); setStressLevel(22); setHrv(72); }}
            className="text-xs px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 cursor-pointer"
          >
            Peak Recovery (8.1h)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 pt-3 border-t border-slate-800/50">
        <div>
          <div className={`flex justify-between text-xs ${theme.textMuted} mb-1`}>
            <span>Sleep Duration</span>
            <span className="font-semibold">{sleepHours} hrs</span>
          </div>
          <input
            type="range" min="4" max="9.5" step="0.1" value={sleepHours}
            onChange={(e) => setSleepHours(parseFloat(e.target.value))}
            className="w-full accent-indigo-500 cursor-pointer"
          />
        </div>
        <div>
          <div className={`flex justify-between text-xs ${theme.textMuted} mb-1`}>
            <span>Calm / Stress Index</span>
            <span className="font-semibold">{stressLevel}/100</span>
          </div>
          <input
            type="range" min="10" max="90" value={stressLevel}
            onChange={(e) => setStressLevel(parseInt(e.target.value, 10))}
            className="w-full accent-rose-500 cursor-pointer"
          />
        </div>
        <div>
          <div className={`flex justify-between text-xs ${theme.textMuted} mb-1`}>
            <span>HRV (Heart Rate Variability)</span>
            <span className="font-semibold">{hrv} ms</span>
          </div>
          <input
            type="range" min="25" max="95" value={hrv}
            onChange={(e) => setHrv(parseInt(e.target.value, 10))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.text} flex flex-col font-sans transition-colors duration-300 ${isMobileLayout ? 'pb-20' : ''}`}>
      {/* TOP BAR */}
      <header className={`border-b ${theme.border} ${theme.surface} backdrop-blur-md px-4 lg:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 sticky top-0 z-30`}>
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl ${accent.bg} flex items-center justify-center shadow-lg text-white`}>
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight">FlowState OS</h1>
              <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${accent.bgSoft} ${theme.isLight ? accent.textLight : accent.text} border ${accent.border} font-semibold`}>
                {isMobileLayout ? 'Mobile' : 'Tablet'}
              </span>
            </div>
            <p className={`text-[11px] ${theme.textMuted}`}>
              {isLowEnergyMode
                ? 'Recovery Mode: Heavy tasks automatically deferred'
                : 'Peak Cognitive Readiness: Ideal for deep work'}
            </p>
          </div>
        </div>

        {/* Workspace Presets (Tablet) */}
        {!isMobileLayout && (
          <div className={`flex items-center gap-1 ${theme.surfaceAlt} p-1 rounded-2xl border ${theme.border}`}>
            {Object.entries(WORKSPACE_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                onClick={() => applyPreset(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  activePreset === key
                    ? `${accent.bg} text-white shadow-sm`
                    : `${theme.textMuted} hover:opacity-90`
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {/* Right Controls: Google Calendar, Cloud Sync, Device Preview, Watch 7, Customizer */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => (gcalToken ? refreshGoogleCalendar() : handleGoogleCalendarConnect())}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
              gcalToken
                ? 'bg-sky-500/15 border-sky-500/35 text-sky-400'
                : `${theme.surfaceAlt} ${theme.border} ${theme.textMuted}`
            }`}
            title={gcalToken ? 'Google Calendar Connected (Click to refresh)' : 'Connect Google Calendar (Read & Write)'}
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">
              {gcalToken
                ? gcalStatus === 'syncing'
                  ? 'Syncing GCal...'
                  : `GCal (${gcalEvents.length})`
                : 'Connect GCal'}
            </span>
          </button>

          <button
            onClick={() => setShowSyncModal(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
              syncStatus === 'synced'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : syncStatus === 'syncing'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                : `${theme.surfaceAlt} ${theme.border} ${theme.textMuted}`
            }`}
            title="Cross-device Cloud Sync & Calendar Settings"
          >
            {syncStatus === 'synced' ? (
              <Cloud className="w-3.5 h-3.5" />
            ) : syncStatus === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CloudOff className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {syncStatus === 'synced'
                ? syncRoomCode
                  ? `Room: ${syncRoomCode}`
                  : user && !user.isAnonymous
                  ? 'Google Synced'
                  : 'Cloud Synced'
                : syncStatus === 'unconfigured'
                ? 'Local Mode'
                : 'Sync'}
            </span>
          </button>

          {!isNarrowScreen && (
            <button
              onClick={() => setDevicePreview(isMobileLayout ? 'tablet' : 'mobile')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${theme.surfaceAlt} ${theme.border} ${theme.textMuted}`}
              title="Preview Phone vs Tablet UI"
            >
              {isMobileLayout ? <Tablet className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">{isMobileLayout ? 'Tablet View' : 'Phone View'}</span>
            </button>
          )}

          <button
            onClick={() => setWatchOpen(!watchOpen)}
            className={`flex items-center gap-2 ${theme.surfaceAlt} border ${theme.border} px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer`}
          >
            <Watch className="w-4 h-4 text-emerald-400" />
            <span className="font-medium hidden md:inline">{sleepHours}h</span>
            <span className="text-slate-600 hidden md:inline">|</span>
            <span className={`font-bold ${isLowEnergyMode ? 'text-amber-400' : 'text-emerald-400'}`}>
              ⚡ {energyScore}
            </span>
          </button>

          <button
            onClick={() => setShowCustomizer(!showCustomizer)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
              showCustomizer ? `${accent.bg} text-white border-transparent` : `${theme.surfaceAlt} ${theme.border}`
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Customize</span>
          </button>
        </div>
      </header>

      {/* CLOUD SYNC & GOOGLE CALENDAR MODAL */}
      {showSyncModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`${theme.surface} border ${theme.border} rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold">Cloud Sync & Google Calendar</h3>
              </div>
              <button onClick={() => setShowSyncModal(false)} className={`text-xs ${theme.textMuted} cursor-pointer`}>
                Close
              </button>
            </div>

            <div className={`p-3.5 rounded-2xl border ${theme.border} ${theme.surfaceAlt} space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5 text-sky-400" /> Google Account & Calendar (Read/Write)
                </span>
                {gcalToken && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400">
                    Calendar Active
                  </span>
                )}
              </div>

              <p className={`text-[11px] ${theme.textMuted}`}>
                Reads today&apos;s Google Calendar events into your Time-Blocking grid and writes scheduled tasks directly to your calendar.
              </p>

              <label className="flex items-center justify-between text-xs pt-1 cursor-pointer">
                <span>Auto-write scheduled tasks to Google Calendar</span>
                <input
                  type="checkbox"
                  checked={autoPushCalendar}
                  onChange={(e) => setAutoPushCalendar(e.target.checked)}
                  className="accent-indigo-500 w-4 h-4 cursor-pointer"
                />
              </label>

              {user && !user.isAnonymous ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
                  <span className="text-xs truncate">{user.email || user.displayName}</span>
                  <div className="flex items-center gap-2">
                    {!gcalToken && (
                      <button
                        onClick={handleGoogleCalendarConnect}
                        className="text-xs px-2.5 py-1.5 rounded-xl bg-sky-600 text-white cursor-pointer"
                      >
                        Grant Calendar Access
                      </button>
                    )}
                    <button
                      onClick={handleLogout}
                      className="text-xs px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-400 flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleGoogleCalendarConnect}
                  className={`w-full py-2.5 rounded-xl ${accent.bg} text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer`}
                >
                  <LogIn className="w-4 h-4" /> Connect Google Account & Calendar
                </button>
              )}

              {(authError || gcalMessage) && (
                <p className="text-[11px] text-amber-400">{authError || gcalMessage}</p>
              )}
            </div>

            <div className={`p-3.5 rounded-2xl border ${theme.border} ${theme.surfaceAlt} space-y-2.5`}>
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-400" /> Instant Tablet ↔ Phone Pair Code
              </span>
              <p className={`text-[11px] ${theme.textMuted}`}>
                Enter the same secret code on your phone and tablet to mirror workspace state in real time.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder="e.g. alex-tab-99"
                  className={`flex-1 ${theme.bg} border ${theme.border} rounded-xl px-3 py-2 text-xs focus:outline-none`}
                />
                <button
                  onClick={applyRoomSync}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Connect
                </button>
              </div>
              {syncRoomCode && (
                <div className="flex items-center justify-between text-[11px] text-emerald-400 pt-1">
                  <span>Active Sync Room: <strong>{syncRoomCode}</strong></span>
                  <button
                    onClick={() => { setSyncRoomCode(''); setRoomInput(''); }}
                    className="text-rose-400 underline cursor-pointer"
                  >
                    Disconnect
                  </button>
                </div>
              )}
            </div>

            {lastSyncedAt && (
              <p className={`text-[11px] text-center ${theme.textMuted}`}>
                Last cloud sync: {lastSyncedAt}
              </p>
            )}
          </div>
        </div>
      )}

      {/* UI CUSTOMIZATION DRAWER */}
      {showCustomizer && (
        <div className={`border-b ${theme.border} ${theme.surface} px-5 py-4`}>
          <div className="max-w-[1600px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-5">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold mb-2">
                <Palette className="w-3.5 h-3.5" /> Surface Theme
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(THEMES).map(([k, t]) => (
                  <button
                    key={k}
                    onClick={() => setThemeKey(k)}
                    className={`text-left px-2.5 py-1.5 rounded-xl text-xs border transition cursor-pointer ${
                      themeKey === k ? `${accent.border} ${accent.bgSoft} font-semibold` : `${theme.border} ${theme.surfaceAlt}`
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold mb-2">
                <Sparkles className="w-3.5 h-3.5" /> Accent & Density
              </div>
              <div className="flex items-center gap-2 mb-2.5">
                {Object.entries(ACCENTS).map(([k, a]) => (
                  <button
                    key={k}
                    onClick={() => setAccentKey(k)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition ${
                      accentKey === k ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : 'opacity-75'
                    }`}
                    style={{ backgroundColor: a.hex }}
                    title={a.name}
                  />
                ))}
              </div>
              <div className="flex gap-1.5">
                {['comfortable', 'compact'].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDensity(d)}
                    className={`px-2.5 py-1 rounded-lg text-xs capitalize border cursor-pointer ${
                      density === d ? `${accent.bg} text-white border-transparent` : `${theme.border} ${theme.surfaceAlt}`
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold mb-2">
                <Hand className="w-3.5 h-3.5" /> Tablet Ergonomics
              </div>
              <div className="flex gap-1.5">
                {[
                  { id: 'right', label: 'Right-Handed S-Pen' },
                  { id: 'left', label: 'Left-Handed S-Pen' },
                ].map((h) => (
                  <button
                    key={h.id}
                    onClick={() => setHandedness(h.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs border cursor-pointer ${
                      handedness === h.id ? `${accent.bg} text-white border-transparent` : `${theme.border} ${theme.surfaceAlt}`
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold mb-2">
                <Layout className="w-3.5 h-3.5" /> Active Modules
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'inbox', label: 'Quick Inbox' },
                  { id: 'habits', label: 'Habits' },
                  { id: 'goals', label: 'Goals' },
                  { id: 'timeblock', label: 'Time-Block' },
                  { id: 'reviews', label: 'Reviews' },
                  { id: 'analytics', label: 'Sleep Chart' },
                  { id: 'pomodoro', label: 'Timer' },
                  { id: 'scratchpad', label: 'S-Pen' },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => toggleModule(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                      modules[m.id] ? `${accent.bgSoft} ${accent.border} font-medium` : `${theme.surfaceAlt} ${theme.border} opacity-50`
                    }`}
                  >
                    {modules[m.id] ? '✓ ' : '+ '}
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GALAXY WATCH 7 SIMULATOR DRAWER */}
      {watchOpen && (
        <div className="px-4 lg:px-5 pt-4 max-w-[1600px] w-full mx-auto">
          {renderWatchSimulatorPanel()}
        </div>
      )}

      {/* MAIN CONTENT: ADAPTIVE MOBILE POCKET VIEW vs TABLET SPLIT-VIEW */}
      {isMobileLayout ? (
        <main className="flex-1 max-w-md w-full mx-auto p-4 space-y-4">
          {mobileTab === 'today' && (
            <>
              {renderHabitsSection()}
              {renderGoalsSection()}
              {renderReviewsSection()}
            </>
          )}
          {mobileTab === 'inbox' && (
            <>
              {renderInboxSection()}
              {renderPomodoroSection()}
            </>
          )}
          {mobileTab === 'plan' && (
            <>
              {renderTimeBlockSection()}
              {renderAnalyticsSection()}
            </>
          )}
          {mobileTab === 'notes' && renderScratchpadSection()}
          {mobileTab === 'watch' && (
            <>
              {renderWatchSimulatorPanel()}
              {renderAnalyticsSection()}
            </>
          )}

          {/* Mobile Bottom Navigation Dock */}
          <nav className={`fixed bottom-0 inset-x-0 z-40 ${theme.surface} border-t ${theme.border} backdrop-blur-lg px-2 py-2 flex justify-around items-center`}>
            {[
              { id: 'today', label: 'Today', icon: CheckCircle2 },
              { id: 'inbox', label: 'Inbox', icon: Inbox, badge: inboxItems.length },
              { id: 'plan', label: 'Schedule', icon: Clock },
              { id: 'notes', label: 'Notes', icon: PenTool },
              { id: 'watch', label: 'Watch 7', icon: Watch },
            ].map((item) => {
              const Icon = item.icon;
              const active = mobileTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setMobileTab(item.id)}
                  className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-medium cursor-pointer transition ${
                    active ? `${theme.isLight ? accent.textLight : accent.text}` : theme.textMuted
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className={`absolute top-0.5 right-2 w-4 h-4 rounded-full ${accent.bg} text-white text-[9px] flex items-center justify-center`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </main>
      ) : (
        <main className={`flex-1 grid grid-cols-1 lg:grid-cols-12 ${gridGap} p-5 max-w-[1600px] w-full mx-auto`}>
          {/* PRIMARY PLANNING COLUMN */}
          <div className={`lg:col-span-7 flex flex-col ${gridGap} ${handedness === 'left' ? 'lg:order-2' : 'lg:order-1'}`}>
            {modules.inbox && renderInboxSection()}
            {modules.habits && renderHabitsSection()}
            {modules.goals && renderGoalsSection()}
            {modules.timeblock && renderTimeBlockSection()}
            {modules.analytics && renderAnalyticsSection()}
            {modules.reviews && renderReviewsSection()}
          </div>

          {/* SECONDARY FOCUS & S-PEN COLUMN */}
          <div className={`lg:col-span-5 flex flex-col ${gridGap} ${handedness === 'left' ? 'lg:order-1' : 'lg:order-2'}`}>
            {modules.pomodoro && renderPomodoroSection()}
            {modules.scratchpad && renderScratchpadSection()}
          </div>
        </main>
      )}
    </div>
  );
}
