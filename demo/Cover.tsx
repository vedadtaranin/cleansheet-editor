import { useState, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useDropzone } from "react-dropzone";
import {
  EMOJI_CATEGORIES,
  EMOJI_CATEGORY_TABS,
  DEFAULT_RECENT_EMOJIS,
  getEmojiDisplayName,
  EMOJI_SKIN_TONE_OPTIONS,
  applyEmojiSkinTone,
  emojiSupportsSkinTone,
  EMOJI_VERSION_MAP,
  type EmojiSkinTone,
} from "./emojiConstants";
import { type LucideIcon } from "lucide-react";
const TOP_DIVIDER_Y = 0;
const TITLE_ICON_PREFIX = "icon:";
type TitleLibraryIcon = { id: string; label: string; Icon: LucideIcon };
type TitleHeaderBackground = {
  type: "gradient" | "image";
  value: string;
  position: { x: number; y: number };
  zoom: number;
};

const TITLE_BACKGROUND_ZOOM_MIN = 100;
const TITLE_BACKGROUND_ZOOM_MAX = 220;
const TITLE_BACKGROUND_ZOOM_STEP = 4;
const TITLE_BACKGROUND_UPLOAD_MAX_BYTES = 20 * 1024 * 1024;

const TITLE_HEADER_GRADIENTS = [
  "linear-gradient(to bottom, rgba(255,244,232,1) 0%, rgba(255,237,223,1) 50%, rgba(255,230,214,1) 100%)",
  "linear-gradient(to bottom, rgba(255,242,228,1) 0%, rgba(255,233,214,1) 52%, rgba(252,225,205,1) 100%)",
  "linear-gradient(to bottom, rgba(255,240,226,1) 0%, rgba(252,231,211,1) 50%, rgba(248,223,201,1) 100%)",
];

import type { Editor } from "@tiptap/react";
const TITLE_BACKGROUND_JAPANESE_WOODBLOCK_PRINT = [4, 5, 6, 8].map(
  (n) => "/art/print-" + n + ".jpg",
);
const TITLE_BACKGROUND_WILLIAM_MORRIS_ARTS_AND_CRAFTS = [2, 3, 6, 8].map(
  (n) => "/art/morris-" + n + ".jpg",
);
const getTitleBackgroundImageUrl = (path: string) => path;
const getTitleBackgroundStaticThumbUrl = (path: string) =>
  path.replace(/\.jpg$/, ".webp");
const TITLE_BACKGROUND_ALL_IMAGES = [
  ...TITLE_BACKGROUND_JAPANESE_WOODBLOCK_PRINT,
  ...TITLE_BACKGROUND_WILLIAM_MORRIS_ARTS_AND_CRAFTS,
] as const;

const TITLE_BACKGROUND_COLOR_AND_GRADIENT_PRESETS = [
  {
    id: "color-neon-cyan",
    value: "linear-gradient(to bottom, #00E5FF 0%, #00E5FF 100%)",
    preview: "#00E5FF",
  },
  {
    id: "color-neon-magenta",
    value: "linear-gradient(to bottom, #FF2D95 0%, #FF2D95 100%)",
    preview: "#FF2D95",
  },
  {
    id: "color-electric-lime",
    value: "linear-gradient(to bottom, #C6FF00 0%, #C6FF00 100%)",
    preview: "#C6FF00",
  },
  {
    id: "color-vivid-orange",
    value: "linear-gradient(to bottom, #FF6A00 0%, #FF6A00 100%)",
    preview: "#FF6A00",
  },
  {
    id: "gradient-sunset-pop",
    value: "linear-gradient(to bottom, #FF6A00 0%, #EE0979 100%)",
    preview: "linear-gradient(to bottom, #FF6A00 0%, #EE0979 100%)",
  },
  {
    id: "gradient-candy-violet",
    value: "linear-gradient(to bottom, #8E2DE2 0%, #FF6FD8 100%)",
    preview: "linear-gradient(to bottom, #8E2DE2 0%, #FF6FD8 100%)",
  },
  {
    id: "gradient-blue-aurora",
    value: "linear-gradient(to bottom, #4FACFE 0%, #00F2FE 100%)",
    preview: "linear-gradient(to bottom, #4FACFE 0%, #00F2FE 100%)",
  },
  {
    id: "gradient-lime-sky",
    value: "linear-gradient(to bottom, #A8FF78 0%, #78FFD6 100%)",
    preview: "linear-gradient(to bottom, #A8FF78 0%, #78FFD6 100%)",
  },
] as const;
const formatLucideLabel = (name: string) =>
  name
    .replace(/\d+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
const getEmojiTooltipLabel = (emoji: string) => {
  return getEmojiDisplayName(emoji);
};

import {
  Star,
  Heart,
  Bookmark,
  Circle,
  Square,
  Triangle,
  Diamond,
  Flag,
  Bell,
  Calendar,
  Clock3,
  Folder,
  FileText,
  Book,
  GraduationCap,
  Lightbulb,
  PenTool,
  Pencil,
  Palette,
  Camera,
  Image as ImageIcon,
  Music,
  Headphones,
  Mic,
  Sparkles,
  Sun,
  Moon,
  Cloud,
  Umbrella,
  Flame,
  Leaf,
  Flower2,
  Coffee,
  Utensils,
  Plane,
  Car,
  Bike,
  Ship,
  Train,
  Bus,
  Home,
  Building2,
  Store,
  Hospital,
  School,
  Globe,
  Map as MapIcon,
  MapPin,
  Navigation,
  Compass,
  Shield,
  Lock,
  Key,
  Wrench,
  Settings,
  Briefcase,
  Wallet,
  ShoppingBag,
  Gift,
  Trophy,
  Medal,
  Target,
  Rocket,
  Zap,
  Battery,
  Cpu,
  HardDrive,
  Database,
  Wifi,
  Bluetooth,
  Smartphone,
  Laptop,
  Monitor,
  Gamepad2,
  Film,
  Clapperboard,
  MessageCircle,
  Mail,
  Phone,
  Users,
  User,
  Handshake,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  HelpCircle,
} from "lucide-react";
const TITLE_LIBRARY_ICONS: TitleLibraryIcon[] = Object.entries({
  Star,
  Heart,
  Bookmark,
  Circle,
  Square,
  Triangle,
  Diamond,
  Flag,
  Bell,
  Calendar,
  Clock3,
  Folder,
  FileText,
  Book,
  GraduationCap,
  Lightbulb,
  PenTool,
  Pencil,
  Palette,
  Camera,
  Image: ImageIcon,
  Music,
  Headphones,
  Mic,
  Sparkles,
  Sun,
  Moon,
  Cloud,
  Umbrella,
  Flame,
  Leaf,
  Flower2,
  Coffee,
  Utensils,
  Plane,
  Car,
  Bike,
  Ship,
  Train,
  Bus,
  Home,
  Building2,
  Store,
  Hospital,
  School,
  Globe,
  Map: MapIcon,
  MapPin,
  Navigation,
  Compass,
  Shield,
  Lock,
  Key,
  Wrench,
  Settings,
  Briefcase,
  Wallet,
  ShoppingBag,
  Gift,
  Trophy,
  Medal,
  Target,
  Rocket,
  Zap,
  Battery,
  Cpu,
  HardDrive,
  Database,
  Wifi,
  Bluetooth,
  Smartphone,
  Laptop,
  Monitor,
  Gamepad2,
  Film,
  Clapperboard,
  MessageCircle,
  Mail,
  Phone,
  Users,
  User,
  Handshake,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  HelpCircle,
}).map(([id, Icon]) => ({ id, label: formatLucideLabel(id), Icon }));
const initial: TitleHeaderBackground = {
  type: "image",
  value: "/art/print-4.jpg",
  position: { x: 50, y: 50 },
  zoom: 120,
};
export function Cover({ editor }: { editor?: Editor | null }) {
  const titleLeftOffset = 0;

  const [pageTitle, setPageTitle] = useState("Above the clouds");
  const [titleEmoji, setTitleEmoji] = useState<string>("🏔️");
  const [showTitleEmojiPicker, setShowTitleEmojiPicker] = useState(false);
  const [titlePickerMode, setTitlePickerMode] = useState<"emojis" | "icons">(
    "emojis",
  );
  const [titleEmojiCategory, setTitleEmojiCategory] =
    useState<string>("smileys");
  const [titleEmojiSkinTone, setTitleEmojiSkinTone] =
    useState<EmojiSkinTone>(0);
  const [recentTitleEmojis, setRecentTitleEmojis] = useState<string[]>(
    DEFAULT_RECENT_EMOJIS,
  );
  const [isTitleEmojiGridAtBottom, setIsTitleEmojiGridAtBottom] =
    useState(false);
  const [maxEmojiVersion, setMaxEmojiVersion] = useState(999);
  const [isTitleHovering, setIsTitleHovering] = useState(false);
  const [titleEmojiTabTooltip, setTitleEmojiTabTooltip] = useState<{
    x: number;
    y: number;
    text: string;
  } | null>(null);
  const [titleHeaderBackground, setTitleHeaderBackground] =
    useState<TitleHeaderBackground | null>(initial);
  const [titleBannerRenderedBackground, setTitleBannerRenderedBackground] =
    useState<TitleHeaderBackground | null>(initial);
  const [isTitleBannerImageLoading, setIsTitleBannerImageLoading] =
    useState(false);
  const [isTitleHeaderBannerHovering, setIsTitleHeaderBannerHovering] =
    useState(false);
  const [isTitleBackgroundRepositionMode, setIsTitleBackgroundRepositionMode] =
    useState(false);
  const [showTitleBackgroundLibrary, setShowTitleBackgroundLibrary] =
    useState(false);
  const [isTitleBackgroundLibraryMounted, setIsTitleBackgroundLibraryMounted] =
    useState(false);
  const [
    isTitleBackgroundLibraryAnimatingOut,
    setIsTitleBackgroundLibraryAnimatingOut,
  ] = useState(false);
  const [isTitleBackgroundRemoving, setIsTitleBackgroundRemoving] =
    useState(false);
  const [titleBackgroundLibraryTab, setTitleBackgroundLibraryTab] = useState<
    "suggestions" | "upload"
  >("suggestions");
  const [titleBackgroundPreviewLoaded, setTitleBackgroundPreviewLoaded] =
    useState<Record<string, boolean>>({});
  const [titleBackgroundPreviewFailed, setTitleBackgroundPreviewFailed] =
    useState<Record<string, boolean>>({});
  const [
    titleBackgroundPreviewUnavailable,
    setTitleBackgroundPreviewUnavailable,
  ] = useState<Record<string, boolean>>({});
  const [titleBackgroundPreviewProgress, setTitleBackgroundPreviewProgress] =
    useState<Record<string, number>>({});
  const [isTitleBackgroundUploadLoading, setIsTitleBackgroundUploadLoading] =
    useState(false);
  const pageTitleRef = useRef<HTMLTextAreaElement | null>(null);
  const titleEmojiPickerRef = useRef<HTMLDivElement | null>(null);
  const titleEmojiGridRef = useRef<HTMLDivElement | null>(null);
  const titleEmojiScrollbarOverlayRef = useRef<HTMLDivElement | null>(null);
  const titleEmojiScrollbarThumbRef = useRef<HTMLDivElement | null>(null);
  const titleEmojiScrollbarRafRef = useRef<number | null>(null);
  const titleBackgroundLibraryRef = useRef<HTMLDivElement | null>(null);
  const titleBackgroundSuggestionsScrollRef = useRef<HTMLDivElement | null>(
    null,
  );
  const titleBackgroundSuggestionsScrollbarOverlayRef =
    useRef<HTMLDivElement | null>(null);
  const titleBackgroundSuggestionsScrollbarThumbRef =
    useRef<HTMLDivElement | null>(null);
  const titleBackgroundSuggestionsScrollbarRafRef = useRef<number | null>(null);
  const titleBannerDragStartRef = useRef<{
    x: number;
    y: number;
    startPos: { x: number; y: number };
  } | null>(null);
  const titleBannerDragPointerRef = useRef<{ x: number; y: number } | null>(
    null,
  );
  const titleBannerDragRafRef = useRef<number | null>(null);
  const titleBannerStateBeforeRepositionRef = useRef<{
    position: { x: number; y: number };
    zoom: number;
  } | null>(null);
  const titleBannerZoomLoopIntervalRef = useRef<number | null>(null);
  const titleBackgroundLibraryOpenTimeoutRef = useRef<number | null>(null);
  const titleBackgroundLibraryCloseTimeoutRef = useRef<number | null>(null);
  const titleBackgroundRemovingTimeoutRef = useRef<number | null>(null);
  const titleHoverSuppressUntilRef = useRef<number>(0);
  const titleEmojiPickerWasOpenRef = useRef(false);
  const titleBackgroundLibraryWasOpenRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const titleBackgroundPreviewLoadedQueueRef = useRef<Set<string>>(new Set());
  const titleBackgroundPreviewLoadedRafRef = useRef<number | null>(null);
  const isPageInteractionLockOpen =
    showTitleBackgroundLibrary || showTitleEmojiPicker;
  const isPageHoverEffectsSuppressed = isPageInteractionLockOpen;

  const markTitleBackgroundPreviewLoaded = useCallback((imagePath: string) => {
    titleBackgroundPreviewLoadedQueueRef.current.add(imagePath);
    if (titleBackgroundPreviewLoadedRafRef.current !== null) return;

    titleBackgroundPreviewLoadedRafRef.current = requestAnimationFrame(() => {
      titleBackgroundPreviewLoadedRafRef.current = null;
      const queued = Array.from(titleBackgroundPreviewLoadedQueueRef.current);
      titleBackgroundPreviewLoadedQueueRef.current.clear();
      if (!queued.length) return;

      setTitleBackgroundPreviewLoaded((prev) => {
        let changed = false;
        const next = { ...prev };
        queued.forEach((path) => {
          if (!next[path]) {
            next[path] = true;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    });
  }, []);

  const markTitleBackgroundPreviewFailed = useCallback((imagePath: string) => {
    setTitleBackgroundPreviewFailed((prev) => {
      if (prev[imagePath]) return prev;
      return { ...prev, [imagePath]: true };
    });
  }, []);

  const markTitleBackgroundPreviewUnavailable = useCallback(
    (imagePath: string) => {
      setTitleBackgroundPreviewUnavailable((prev) => {
        if (prev[imagePath]) return prev;
        return { ...prev, [imagePath]: true };
      });
    },
    [],
  );

  const refreshHoverFromCursor = useCallback(() => {
    const pointer = lastPointerRef.current;
    if (!pointer) return;

    const target = document.elementFromPoint(
      pointer.x,
      pointer.y,
    ) as HTMLElement | null;
    if (!target) return;

    const overEvent = new MouseEvent("mouseover", {
      bubbles: true,
      cancelable: true,
      clientX: pointer.x,
      clientY: pointer.y,
      view: window,
    });
    target.dispatchEvent(overEvent);

    const moveEvent = new MouseEvent("mousemove", {
      bubbles: true,
      cancelable: true,
      clientX: pointer.x,
      clientY: pointer.y,
      view: window,
    });
    target.dispatchEvent(moveEvent);
  }, []);

  useEffect(() => {
    const handlePointerUpdate = (event: MouseEvent) => {
      lastPointerRef.current = { x: event.clientX, y: event.clientY };
    };

    document.addEventListener("mousemove", handlePointerUpdate, true);
    return () =>
      document.removeEventListener("mousemove", handlePointerUpdate, true);
  }, []);

  useEffect(() => {
    return () => {
      if (titleBackgroundLibraryOpenTimeoutRef.current !== null) {
        window.clearTimeout(titleBackgroundLibraryOpenTimeoutRef.current);
      }
      if (titleBackgroundLibraryCloseTimeoutRef.current !== null) {
        window.clearTimeout(titleBackgroundLibraryCloseTimeoutRef.current);
      }
      if (titleBackgroundRemovingTimeoutRef.current !== null) {
        window.clearTimeout(titleBackgroundRemovingTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = pageTitleRef.current;
    if (!el) return;
    let lastWidth = -1;
    const fitTitle = () => {
      if (el.clientWidth === lastWidth) return;
      lastWidth = el.clientWidth;
      el.style.height = "0px";
      el.style.height = Math.max(52, el.scrollHeight) + "px";
    };
    fitTitle();
    const observer = new ResizeObserver(fitTitle);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("cs-title-emoji-skin-tone");
      if (raw == null) return;
      const parsed = Number(raw);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 5) {
        setTitleEmojiSkinTone(parsed as EmojiSkinTone);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "cs-title-emoji-skin-tone",
        String(titleEmojiSkinTone),
      );
    } catch {
      // ignore
    }
  }, [titleEmojiSkinTone]);

  // Detect max emoji version supported by the platform via canvas rendering.
  // Color emojis render with multiple hues; unsupported codepoints render as
  // monochrome .notdef / tofu glyphs.
  useEffect(() => {
    const testColorEmoji = (char: string): boolean => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext("2d");
        if (!ctx) return true;
        ctx.font = "24px sans-serif";
        ctx.fillText(char, 4, 4);
        const { data } = ctx.getImageData(0, 0, 32, 32);
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 20) continue; // skip transparent pixels
          const r = data[i],
            g = data[i + 1],
            b = data[i + 2];
          if (
            Math.abs(r - g) > 10 ||
            Math.abs(g - b) > 10 ||
            Math.abs(r - b) > 10
          ) {
            return true; // has colour → real colour emoji
          }
        }
        return false; // all greyscale → .notdef / tofu
      } catch {
        return true;
      }
    };
    // Test one sample emoji from each version tier
    const supportsV14 = testColorEmoji("\u{1FAE0}"); // 🫠 melting face
    const supportsV15 = supportsV14 && testColorEmoji("\u{1FAE8}"); // 🫨 shaking face
    if (supportsV15) setMaxEmojiVersion(999);
    else if (supportsV14) setMaxEmojiVersion(14);
    else setMaxEmojiVersion(13.1);
  }, []);
  useEffect(() => {
    if (!showTitleEmojiPicker) return;

    const handlePointerDownOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-title-emoji-picker]")) return;
      if (target.closest("[data-title-emoji-trigger]")) return;
      if (target.closest("[data-page-title-input]")) return;
      setShowTitleEmojiPicker(false);
    };

    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowTitleEmojiPicker(false);
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("mousedown", handlePointerDownOutside, true);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("mousedown", handlePointerDownOutside, true);
    };
  }, [showTitleEmojiPicker]);

  useEffect(() => {
    if (showTitleEmojiPicker) return;
    setTitleEmojiTabTooltip(null);
  }, [showTitleEmojiPicker]);

  useEffect(() => {
    if (!showTitleBackgroundLibrary) return;

    const handlePointerDownOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-title-background-library]")) return;
      e.preventDefault();
      e.stopPropagation();
      setShowTitleBackgroundLibrary(false);
    };

    document.addEventListener("mousedown", handlePointerDownOutside, true);
    return () =>
      document.removeEventListener("mousedown", handlePointerDownOutside, true);
  }, [showTitleBackgroundLibrary]);

  useEffect(() => {
    if (showTitleBackgroundLibrary) {
      if (titleBackgroundLibraryCloseTimeoutRef.current !== null) {
        window.clearTimeout(titleBackgroundLibraryCloseTimeoutRef.current);
        titleBackgroundLibraryCloseTimeoutRef.current = null;
      }
      setIsTitleBackgroundLibraryMounted(true);
      setIsTitleBackgroundLibraryAnimatingOut(false);
      return;
    }

    if (!isTitleBackgroundLibraryMounted) return;

    setIsTitleBackgroundLibraryAnimatingOut(true);
    titleBackgroundLibraryCloseTimeoutRef.current = window.setTimeout(() => {
      setIsTitleBackgroundLibraryMounted(false);
      setIsTitleBackgroundLibraryAnimatingOut(false);
      titleBackgroundLibraryCloseTimeoutRef.current = null;
    }, 140);
  }, [showTitleBackgroundLibrary, isTitleBackgroundLibraryMounted]);

  useEffect(() => {
    if (showTitleEmojiPicker) {
      titleEmojiPickerWasOpenRef.current = true;
      return;
    }

    if (!titleEmojiPickerWasOpenRef.current) return;
    titleEmojiPickerWasOpenRef.current = false;

    requestAnimationFrame(() => {
      refreshHoverFromCursor();
    });
    const timeout = window.setTimeout(() => {
      refreshHoverFromCursor();
    }, 160);

    return () => window.clearTimeout(timeout);
  }, [showTitleEmojiPicker, refreshHoverFromCursor]);

  useEffect(() => {
    if (showTitleBackgroundLibrary) {
      titleBackgroundLibraryWasOpenRef.current = true;
      return;
    }

    if (!titleBackgroundLibraryWasOpenRef.current) return;
    titleBackgroundLibraryWasOpenRef.current = false;

    requestAnimationFrame(() => {
      refreshHoverFromCursor();
    });
    const timeout = window.setTimeout(() => {
      refreshHoverFromCursor();
    }, 200);

    return () => window.clearTimeout(timeout);
  }, [showTitleBackgroundLibrary, refreshHoverFromCursor]);

  useEffect(() => {
    if (!showTitleBackgroundLibrary) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowTitleBackgroundLibrary(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showTitleBackgroundLibrary]);

  useEffect(() => {
    if (
      !showTitleBackgroundLibrary ||
      titleBackgroundLibraryTab !== "suggestions"
    )
      return;

    if (titleBackgroundPreviewLoadedRafRef.current !== null) {
      cancelAnimationFrame(titleBackgroundPreviewLoadedRafRef.current);
      titleBackgroundPreviewLoadedRafRef.current = null;
    }
    titleBackgroundPreviewLoadedQueueRef.current.clear();

    const imagePaths = [
      ...TITLE_BACKGROUND_JAPANESE_WOODBLOCK_PRINT,
      ...TITLE_BACKGROUND_WILLIAM_MORRIS_ARTS_AND_CRAFTS,
    ];

    let isCancelled = false;

    imagePaths.forEach((imagePath) => {
      if (
        titleBackgroundPreviewLoaded[imagePath] ||
        titleBackgroundPreviewFailed[imagePath]
      )
        return;

      const img = new Image();
      img.onload = () => {
        if (!isCancelled) markTitleBackgroundPreviewLoaded(imagePath);
      };
      img.onerror = () => {
        if (!isCancelled) {
          markTitleBackgroundPreviewFailed(imagePath);
        }
      };
      img.src = getTitleBackgroundStaticThumbUrl(imagePath);
    });

    return () => {
      isCancelled = true;
      if (titleBackgroundPreviewLoadedRafRef.current !== null) {
        cancelAnimationFrame(titleBackgroundPreviewLoadedRafRef.current);
        titleBackgroundPreviewLoadedRafRef.current = null;
      }
      titleBackgroundPreviewLoadedQueueRef.current.clear();
    };
  }, [
    showTitleBackgroundLibrary,
    titleBackgroundLibraryTab,
    titleBackgroundPreviewLoaded,
    titleBackgroundPreviewFailed,
    markTitleBackgroundPreviewLoaded,
    markTitleBackgroundPreviewFailed,
  ]);

  useEffect(() => {
    if (
      !showTitleBackgroundLibrary ||
      titleBackgroundLibraryTab !== "suggestions"
    )
      return;

    const imagePaths = [
      ...TITLE_BACKGROUND_JAPANESE_WOODBLOCK_PRINT,
      ...TITLE_BACKGROUND_WILLIAM_MORRIS_ARTS_AND_CRAFTS,
    ];

    setTitleBackgroundPreviewProgress((prev) => {
      const next = { ...prev };
      let changed = false;

      imagePaths.forEach((path) => {
        const current = next[path] ?? 0;
        if (current > 0) return;
        next[path] = 8;
        changed = true;
      });

      return changed ? next : prev;
    });

    const interval = window.setInterval(() => {
      setTitleBackgroundPreviewProgress((prev) => {
        const next = { ...prev };
        let changed = false;

        imagePaths.forEach((path) => {
          if (
            titleBackgroundPreviewLoaded[path] ||
            titleBackgroundPreviewUnavailable[path]
          ) {
            const target = titleBackgroundPreviewLoaded[path] ? 100 : 0;
            if ((next[path] ?? 0) !== target) {
              next[path] = target;
              changed = true;
            }
            return;
          }

          const current = next[path] ?? 8;
          const updated = Math.min(90, current + 6);
          if (updated !== current) {
            next[path] = updated;
            changed = true;
          }
        });

        return changed ? next : prev;
      });
    }, 120);

    return () => window.clearInterval(interval);
  }, [
    showTitleBackgroundLibrary,
    titleBackgroundLibraryTab,
    titleBackgroundPreviewLoaded,
    titleBackgroundPreviewUnavailable,
  ]);

  useEffect(() => {
    if (!showTitleBackgroundLibrary) return;
    setIsTitleHovering(false);
    setIsTitleHeaderBannerHovering(true);
  }, [showTitleBackgroundLibrary]);

  const updateTitleEmojiGridFade = useCallback(() => {
    const grid = titleEmojiGridRef.current;
    if (!grid) return;
    const atBottom =
      grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 5;
    setIsTitleEmojiGridAtBottom(atBottom);
  }, []);

  const updateTitleEmojiScrollbar = useCallback(() => {
    const scroller = titleEmojiGridRef.current;
    const overlay = titleEmojiScrollbarOverlayRef.current;
    const thumb = titleEmojiScrollbarThumbRef.current;
    if (!scroller || !overlay || !thumb) return;

    const { scrollTop, scrollHeight, clientHeight } = scroller;
    const hasOverflow = scrollHeight > clientHeight + 1;

    if (!hasOverflow) {
      overlay.style.display = "none";
      return;
    }

    overlay.style.display = "block";
    overlay.style.height = `${clientHeight}px`;

    const thumbHeight = Math.max(
      18,
      (clientHeight * clientHeight) / scrollHeight,
    );
    const maxThumbTop = Math.max(0, clientHeight - thumbHeight);
    const maxScrollTop = Math.max(1, scrollHeight - clientHeight);
    const thumbTop = (scrollTop / maxScrollTop) * maxThumbTop;

    thumb.style.height = `${thumbHeight}px`;
    thumb.style.transform = `translateY(${thumbTop}px)`;
  }, []);

  const updateTitleBackgroundSuggestionsScrollbar = useCallback(() => {
    const scroller = titleBackgroundSuggestionsScrollRef.current;
    const overlay = titleBackgroundSuggestionsScrollbarOverlayRef.current;
    const thumb = titleBackgroundSuggestionsScrollbarThumbRef.current;
    if (!scroller || !overlay || !thumb) return;

    const { scrollTop, scrollHeight, clientHeight } = scroller;
    const hasOverflow = scrollHeight > clientHeight + 1;

    if (!hasOverflow) {
      overlay.style.display = "none";
      return;
    }

    overlay.style.display = "block";
    overlay.style.height = `${clientHeight}px`;

    const thumbHeight = Math.max(
      18,
      (clientHeight * clientHeight) / scrollHeight,
    );
    const maxThumbTop = Math.max(0, clientHeight - thumbHeight);
    const maxScrollTop = Math.max(1, scrollHeight - clientHeight);
    const thumbTop = (scrollTop / maxScrollTop) * maxThumbTop;

    thumb.style.height = `${thumbHeight}px`;
    thumb.style.transform = `translateY(${thumbTop}px)`;
  }, []);

  useEffect(() => {
    if (!showTitleEmojiPicker) return;
    requestAnimationFrame(updateTitleEmojiGridFade);
  }, [
    showTitleEmojiPicker,
    titleEmojiCategory,
    titlePickerMode,
    updateTitleEmojiGridFade,
  ]);

  useEffect(() => {
    if (!showTitleEmojiPicker) return;

    const grid = titleEmojiGridRef.current;
    if (!grid) return;

    if (grid.scrollTop !== 0) {
      grid.scrollTop = 0;
    }

    requestAnimationFrame(updateTitleEmojiGridFade);
  }, [
    showTitleEmojiPicker,
    titlePickerMode,
    titleEmojiCategory,
    updateTitleEmojiGridFade,
  ]);

  useEffect(() => {
    if (!showTitleEmojiPicker) return;

    const scroller = titleEmojiGridRef.current;
    if (!scroller) return;

    const scheduleUpdate = () => {
      if (titleEmojiScrollbarRafRef.current !== null) return;
      titleEmojiScrollbarRafRef.current = window.requestAnimationFrame(() => {
        titleEmojiScrollbarRafRef.current = null;
        updateTitleEmojiScrollbar();
      });
    };

    const onScroll = () => scheduleUpdate();
    const onResize = () => scheduleUpdate();

    scroller.addEventListener("scroll", onScroll);
    window.addEventListener("resize", onResize);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        scheduleUpdate();
      });
      resizeObserver.observe(scroller);
    }

    scheduleUpdate();

    return () => {
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      resizeObserver?.disconnect();
      if (titleEmojiScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(titleEmojiScrollbarRafRef.current);
        titleEmojiScrollbarRafRef.current = null;
      }
    };
  }, [
    showTitleEmojiPicker,
    titlePickerMode,
    titleEmojiCategory,
    updateTitleEmojiScrollbar,
  ]);

  useEffect(() => {
    if (
      !showTitleBackgroundLibrary ||
      titleBackgroundLibraryTab !== "suggestions"
    )
      return;

    const scroller = titleBackgroundSuggestionsScrollRef.current;
    if (!scroller) return;

    const scheduleUpdate = () => {
      if (titleBackgroundSuggestionsScrollbarRafRef.current !== null) return;
      titleBackgroundSuggestionsScrollbarRafRef.current =
        window.requestAnimationFrame(() => {
          titleBackgroundSuggestionsScrollbarRafRef.current = null;
          updateTitleBackgroundSuggestionsScrollbar();
        });
    };

    const onScroll = () => scheduleUpdate();
    const onResize = () => scheduleUpdate();

    scroller.addEventListener("scroll", onScroll);
    window.addEventListener("resize", onResize);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        scheduleUpdate();
      });
      resizeObserver.observe(scroller);
    }

    scheduleUpdate();

    return () => {
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      resizeObserver?.disconnect();
      if (titleBackgroundSuggestionsScrollbarRafRef.current !== null) {
        window.cancelAnimationFrame(
          titleBackgroundSuggestionsScrollbarRafRef.current,
        );
        titleBackgroundSuggestionsScrollbarRafRef.current = null;
      }
    };
  }, [
    showTitleBackgroundLibrary,
    titleBackgroundLibraryTab,
    titleBackgroundPreviewLoaded,
    titleBackgroundPreviewUnavailable,
    updateTitleBackgroundSuggestionsScrollbar,
  ]);

  const handleTitleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key !== "Enter") return;
      e.preventDefault();

      if (!editor) return;

      requestAnimationFrame(() => {
        editor.chain().focus("end").run();
      });
    },
    [editor],
  );

  const titleCategoryEmojis =
    EMOJI_CATEGORIES[titleEmojiCategory as keyof typeof EMOJI_CATEGORIES] ?? [];
  const showTitleSkinToneControls =
    titleEmojiCategory === (EMOJI_CATEGORY_TABS[0]?.id ?? "");
  const recentTitleEmojiSet = new Set(recentTitleEmojis);
  const selectedTitleIconId = titleEmoji.startsWith(TITLE_ICON_PREFIX)
    ? titleEmoji.slice(TITLE_ICON_PREFIX.length)
    : null;
  const selectedTitleIconDef = selectedTitleIconId
    ? (TITLE_LIBRARY_ICONS.find(
        (icon) =>
          icon.id === selectedTitleIconId ||
          icon.id.toLowerCase() === selectedTitleIconId.toLowerCase(),
      ) ?? null)
    : null;

  const emojiSupported = useCallback(
    (emoji: string): boolean => {
      return (EMOJI_VERSION_MAP[emoji] ?? 0) <= maxEmojiVersion;
    },
    [maxEmojiVersion],
  );

  const filteredRecentTitleEmojis = recentTitleEmojis.filter(emojiSupported);
  const showRecentInTitleSmileys =
    titleEmojiCategory === "smileys" && filteredRecentTitleEmojis.length > 0;
  const titleCategoryEmojisWithoutRecent = (
    showRecentInTitleSmileys
      ? titleCategoryEmojis.filter(
          (emoji: string) => !recentTitleEmojiSet.has(emoji),
        )
      : titleCategoryEmojis
  ).filter(emojiSupported);

  const handleSelectTitleEmoji = useCallback(
    (emoji: string) => {
      const selectedEmoji = emojiSupportsSkinTone(emoji)
        ? applyEmojiSkinTone(emoji, titleEmojiSkinTone)
        : emoji;
      setTitleEmoji(selectedEmoji);
      setRecentTitleEmojis((prev) =>
        [selectedEmoji, ...prev.filter((e) => e !== selectedEmoji)].slice(
          0,
          16,
        ),
      );
      setTitleEmojiTabTooltip(null);
      setShowTitleEmojiPicker(false);
    },
    [titleEmojiSkinTone],
  );

  const handleRemoveTitleEmoji = useCallback(() => {
    setTitleEmoji("");
    setTitleEmojiTabTooltip(null);
    setShowTitleEmojiPicker(false);
  }, []);

  const handleSelectTitleIcon = useCallback((iconId: string) => {
    setTitleEmoji(`${TITLE_ICON_PREFIX}${iconId}`);
    setTitleEmojiTabTooltip(null);
    setShowTitleEmojiPicker(false);
  }, []);

  const handleEnableTitleBackground = useCallback(() => {
    setTitleHeaderBackground((prev) => {
      if (prev) return prev;
      const randomIndex = Math.floor(
        Math.random() * TITLE_BACKGROUND_ALL_IMAGES.length,
      );
      const randomImage = TITLE_BACKGROUND_ALL_IMAGES[randomIndex];
      return {
        type: "image",
        value: randomImage,
        position: { x: 50, y: 50 },
        zoom: 120,
      };
    });
    setTitleBackgroundLibraryTab("suggestions");
    setIsTitleHeaderBannerHovering(true);
    if (titleBackgroundLibraryOpenTimeoutRef.current !== null) {
      window.clearTimeout(titleBackgroundLibraryOpenTimeoutRef.current);
      titleBackgroundLibraryOpenTimeoutRef.current = null;
    }
    setShowTitleBackgroundLibrary(false);
    titleBackgroundLibraryOpenTimeoutRef.current = window.setTimeout(() => {
      setShowTitleBackgroundLibrary(true);
      titleBackgroundLibraryOpenTimeoutRef.current = null;
    }, 140);
  }, []);

  const handleCycleTitleBackgroundGradient = useCallback(() => {
    setTitleHeaderBackground((prev) => {
      if (!prev || prev.type === "image")
        return {
          type: "gradient",
          value: TITLE_HEADER_GRADIENTS[0],
          position: { x: 50, y: 50 },
          zoom: 120,
        };
      const index = TITLE_HEADER_GRADIENTS.indexOf(prev.value);
      const nextIndex =
        index === -1 ? 0 : (index + 1) % TITLE_HEADER_GRADIENTS.length;
      return {
        ...prev,
        type: "gradient",
        value: TITLE_HEADER_GRADIENTS[nextIndex],
      };
    });
  }, []);

  const handleToggleTitleBackgroundLibrary = useCallback(() => {
    setTitleBackgroundLibraryTab("suggestions");
    setIsTitleHeaderBannerHovering(true);
    setShowTitleBackgroundLibrary((prev) => !prev);
  }, []);

  const preserveViewportPositionAfterBackgroundChange = useCallback(() => {
    const lockedX = window.scrollX;
    const lockedY = window.scrollY;

    const restore = () => {
      if (
        Math.abs(window.scrollY - lockedY) < 1 &&
        Math.abs(window.scrollX - lockedX) < 1
      )
        return;
      window.scrollTo(lockedX, lockedY);
    };

    requestAnimationFrame(() => {
      restore();
      requestAnimationFrame(() => {
        restore();
      });
    });

    window.setTimeout(restore, 120);
    window.setTimeout(restore, 260);
  }, []);

  const handleSelectTitleBackgroundGradient = useCallback(
    (gradient: string) => {
      preserveViewportPositionAfterBackgroundChange();
      setTitleHeaderBackground((prev) => {
        if (!prev) {
          return {
            type: "gradient",
            value: gradient,
            position: { x: 50, y: 50 },
            zoom: 120,
          };
        }
        return { ...prev, type: "gradient", value: gradient };
      });
      setShowTitleBackgroundLibrary(false);
    },
    [preserveViewportPositionAfterBackgroundChange],
  );

  const handleSelectTitleBackgroundPresetImage = useCallback(
    (imagePath: string) => {
      preserveViewportPositionAfterBackgroundChange();
      setTitleHeaderBackground((prev) => ({
        type: "image",
        value: imagePath,
        position: prev?.position ?? { x: 50, y: 50 },
        zoom: prev?.zoom ?? 120,
      }));
      setShowTitleBackgroundLibrary(false);
    },
    [preserveViewportPositionAfterBackgroundChange],
  );

  const handleUploadTitleBackgroundImage = useCallback(
    (file: File) => {
      setIsTitleBackgroundUploadLoading(true);
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result;
        if (typeof dataUrl !== "string") {
          setIsTitleBackgroundUploadLoading(false);
          return;
        }
        preserveViewportPositionAfterBackgroundChange();
        setTitleHeaderBackground({
          type: "image",
          value: dataUrl,
          position: { x: 50, y: 50 },
          zoom: 120,
        });
        setIsTitleBackgroundUploadLoading(false);
        setShowTitleBackgroundLibrary(false);
      };
      reader.onerror = () => {
        setIsTitleBackgroundUploadLoading(false);
      };
      reader.readAsDataURL(file);
    },
    [preserveViewportPositionAfterBackgroundChange],
  );

  const handleDropTitleBackgroundImage = useCallback(
    (files: File[]) => {
      const file = files[0];
      if (
        !file ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      )
        return;
      if (file.size > TITLE_BACKGROUND_UPLOAD_MAX_BYTES) return;
      handleUploadTitleBackgroundImage(file);
    },
    [handleUploadTitleBackgroundImage],
  );

  const handleTitleBackgroundTileImageError = useCallback(
    (imagePath: string, currentSrc: string) => {
      const isThumbError = currentSrc.includes(".webp");
      if (isThumbError) {
        setTitleBackgroundPreviewProgress((prev) => {
          const current = prev[imagePath] ?? 0;
          const nextProgress = Math.max(current, 35);
          if (nextProgress === current) return prev;
          return { ...prev, [imagePath]: nextProgress };
        });
        markTitleBackgroundPreviewFailed(imagePath);
        return;
      }
      setTitleBackgroundPreviewProgress((prev) => {
        if ((prev[imagePath] ?? 0) === 0) return prev;
        return { ...prev, [imagePath]: 0 };
      });
      markTitleBackgroundPreviewUnavailable(imagePath);
    },
    [markTitleBackgroundPreviewFailed, markTitleBackgroundPreviewUnavailable],
  );

  const renderTitleBackgroundImageTile = useCallback(
    (imagePath: string, ariaLabel: string) => {
      const selected =
        titleHeaderBackground?.type === "image" &&
        titleHeaderBackground.value === imagePath;
      const isUnavailable = !!titleBackgroundPreviewUnavailable[imagePath];
      const isLoaded = !!titleBackgroundPreviewLoaded[imagePath];
      const progress =
        titleBackgroundPreviewProgress[imagePath] ?? (isLoaded ? 100 : 8);
      const tileSrc = titleBackgroundPreviewFailed[imagePath]
        ? getTitleBackgroundImageUrl(imagePath)
        : getTitleBackgroundStaticThumbUrl(imagePath);

      return (
        <button
          key={imagePath}
          type="button"
          data-title-background-library
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleSelectTitleBackgroundPresetImage(imagePath);
          }}
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onMouseUp={(e) => {
            e.stopPropagation();
          }}
          style={{
            height: 42,
            borderRadius: 6,
            border: selected ? "2px solid #2C2F2E" : "1px solid #e0e0e0",
            cursor: "pointer",
            overflow: "hidden",
            position: "relative",
            background: "#fff",
            padding: 0,
          }}
          aria-label={ariaLabel}
        >
          {!isLoaded && !isUnavailable && (
            <span
              style={{
                position: "absolute",
                left: 4,
                right: 4,
                bottom: 4,
                height: 2,
                borderRadius: 999,
                background: "rgba(44,47,46,0.18)",
                overflow: "hidden",
                zIndex: 2,
                pointerEvents: "none",
              }}
            >
              <span
                style={{
                  display: "block",
                  width: `${Math.max(8, Math.min(100, progress))}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: "#2C2F2E",
                  transition: "width 140ms cubic-bezier(0.4,0.2,0.2,1)",
                }}
              />
            </span>
          )}
          {isUnavailable && (
            <span
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                width: 18,
                height: 18,
                marginTop: -9,
                marginLeft: -9,
                borderRadius: "50%",
                border: "1px solid rgba(44,47,46,0.35)",
                background: "rgba(255,255,255,0.9)",
                color: "rgba(44,47,46,0.7)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 2,
                pointerEvents: "none",
                fontSize: 12,
                lineHeight: 1,
              }}
              aria-hidden="true"
            >
              !
            </span>
          )}
          <img
            src={tileSrc}
            alt=""
            loading="eager"
            decoding="async"
            draggable={false}
            onLoad={() => {
              markTitleBackgroundPreviewLoaded(imagePath);
              setTitleBackgroundPreviewProgress((prev) => {
                if ((prev[imagePath] ?? 0) === 100) return prev;
                return { ...prev, [imagePath]: 100 };
              });
            }}
            onError={(e) =>
              handleTitleBackgroundTileImageError(
                imagePath,
                e.currentTarget.currentSrc || e.currentTarget.src,
              )
            }
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center",
              display: "block",
              userSelect: "none",
              opacity: isUnavailable ? 0.35 : 1,
            }}
          />
        </button>
      );
    },
    [
      handleSelectTitleBackgroundPresetImage,
      titleHeaderBackground,
      titleBackgroundPreviewFailed,
      titleBackgroundPreviewLoaded,
      titleBackgroundPreviewUnavailable,
      titleBackgroundPreviewProgress,
      markTitleBackgroundPreviewLoaded,
      handleTitleBackgroundTileImageError,
    ],
  );

  const {
    getRootProps: getTitleBackgroundUploadRootProps,
    getInputProps: getTitleBackgroundUploadInputProps,
    open: openTitleBackgroundUploadDialog,
    isDragActive: isTitleBackgroundUploadDragActive,
  } = useDropzone({
    onDrop: handleDropTitleBackgroundImage,
    multiple: false,
    accept: { "image/jpeg": [], "image/png": [], "image/webp": [] },
    maxSize: TITLE_BACKGROUND_UPLOAD_MAX_BYTES,
    noClick: true,
    noKeyboard: true,
  });

  const adjustTitleBackgroundZoom = useCallback((delta: number) => {
    setTitleHeaderBackground((prev) => {
      if (!prev) return prev;
      const nextZoom = Math.max(
        TITLE_BACKGROUND_ZOOM_MIN,
        Math.min(TITLE_BACKGROUND_ZOOM_MAX, prev.zoom + delta),
      );
      if (nextZoom === prev.zoom) return prev;
      return { ...prev, zoom: nextZoom };
    });
  }, []);

  const stopTitleBackgroundZoomLoop = useCallback(() => {
    if (titleBannerZoomLoopIntervalRef.current !== null) {
      window.clearInterval(titleBannerZoomLoopIntervalRef.current);
      titleBannerZoomLoopIntervalRef.current = null;
    }
  }, []);

  const startTitleBackgroundZoomLoop = useCallback(
    (delta: number) => {
      adjustTitleBackgroundZoom(delta);
      stopTitleBackgroundZoomLoop();
      titleBannerZoomLoopIntervalRef.current = window.setInterval(() => {
        adjustTitleBackgroundZoom(delta);
      }, 70);
    },
    [adjustTitleBackgroundZoom, stopTitleBackgroundZoomLoop],
  );

  const handleRepositionTitleBackground = useCallback(() => {
    if (!titleHeaderBackground) return;
    setShowTitleBackgroundLibrary(false);
    titleBannerStateBeforeRepositionRef.current = {
      position: { ...titleHeaderBackground.position },
      zoom: titleHeaderBackground.zoom,
    };
    setIsTitleBackgroundRepositionMode(true);
  }, [titleHeaderBackground]);

  const handleSaveTitleBackgroundPosition = useCallback(() => {
    setIsTitleBackgroundRepositionMode(false);
    titleBannerStateBeforeRepositionRef.current = null;
    stopTitleBackgroundZoomLoop();
  }, [stopTitleBackgroundZoomLoop]);

  const handleCancelTitleBackgroundPosition = useCallback(() => {
    const previous = titleBannerStateBeforeRepositionRef.current;
    if (previous) {
      setTitleHeaderBackground((prev) =>
        prev
          ? { ...prev, position: previous.position, zoom: previous.zoom }
          : prev,
      );
    }
    setIsTitleBackgroundRepositionMode(false);
    titleBannerStateBeforeRepositionRef.current = null;
    stopTitleBackgroundZoomLoop();
  }, [stopTitleBackgroundZoomLoop]);

  const handleRemoveTitleBackground = useCallback(() => {
    preserveViewportPositionAfterBackgroundChange();
    const suppressMs = 420;
    if (titleBackgroundRemovingTimeoutRef.current !== null) {
      window.clearTimeout(titleBackgroundRemovingTimeoutRef.current);
      titleBackgroundRemovingTimeoutRef.current = null;
    }
    titleHoverSuppressUntilRef.current = Date.now() + suppressMs;
    setIsTitleHovering(false);
    setIsTitleHeaderBannerHovering(false);
    setIsTitleBackgroundRemoving(true);
    setTitleHeaderBackground(null);
    setIsTitleBackgroundRepositionMode(false);
    setShowTitleBackgroundLibrary(false);
    titleBannerStateBeforeRepositionRef.current = null;
    stopTitleBackgroundZoomLoop();
    titleBackgroundRemovingTimeoutRef.current = window.setTimeout(() => {
      setIsTitleBackgroundRemoving(false);
      titleBackgroundRemovingTimeoutRef.current = null;
    }, suppressMs);
  }, [
    preserveViewportPositionAfterBackgroundChange,
    stopTitleBackgroundZoomLoop,
  ]);

  useEffect(() => {
    if (!isTitleBackgroundRepositionMode) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!titleBannerDragStartRef.current) return;
      titleBannerDragPointerRef.current = { x: e.clientX, y: e.clientY };
      if (titleBannerDragRafRef.current !== null) return;

      titleBannerDragRafRef.current = requestAnimationFrame(() => {
        titleBannerDragRafRef.current = null;
        const dragState = titleBannerDragStartRef.current;
        const pointer = titleBannerDragPointerRef.current;
        if (!dragState || !pointer) return;

        const dx = pointer.x - dragState.x;
        const dy = pointer.y - dragState.y;
        const nextX = Math.max(
          0,
          Math.min(100, dragState.startPos.x - dx * 0.2),
        );
        const nextY = Math.max(
          0,
          Math.min(100, dragState.startPos.y - dy * 0.2),
        );

        setTitleHeaderBackground((prev) =>
          prev ? { ...prev, position: { x: nextX, y: nextY } } : prev,
        );
      });
    };

    const handleMouseUp = () => {
      titleBannerDragStartRef.current = null;
      titleBannerDragPointerRef.current = null;
      if (titleBannerDragRafRef.current !== null) {
        cancelAnimationFrame(titleBannerDragRafRef.current);
        titleBannerDragRafRef.current = null;
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      if (titleBannerDragRafRef.current !== null) {
        cancelAnimationFrame(titleBannerDragRafRef.current);
        titleBannerDragRafRef.current = null;
      }
      titleBannerDragPointerRef.current = null;
    };
  }, [isTitleBackgroundRepositionMode]);

  useEffect(() => {
    if (isTitleBackgroundRepositionMode) return;
    stopTitleBackgroundZoomLoop();
  }, [isTitleBackgroundRepositionMode, stopTitleBackgroundZoomLoop]);

  useEffect(() => {
    if (titleHeaderBackground) {
      if (titleHeaderBackground.type === "image") {
        setIsTitleBannerImageLoading(true);
        let isCancelled = false;
        const imageToLoad = new Image();
        imageToLoad.onload = () => {
          if (isCancelled) return;
          setTitleBannerRenderedBackground(titleHeaderBackground);
          setIsTitleBannerImageLoading(false);
        };
        imageToLoad.onerror = () => {
          if (isCancelled) return;
          setTitleBannerRenderedBackground(titleHeaderBackground);
          setIsTitleBannerImageLoading(false);
        };
        imageToLoad.src = getTitleBackgroundImageUrl(
          titleHeaderBackground.value,
        );
        return () => {
          isCancelled = true;
        };
      }

      setIsTitleBannerImageLoading(false);
      setTitleBannerRenderedBackground(titleHeaderBackground);
      return;
    }

    setIsTitleBannerImageLoading(false);
    setTitleBannerRenderedBackground(null);
  }, [titleHeaderBackground]);

  useEffect(
    () => () => {
      stopTitleBackgroundZoomLoop();
    },
    [stopTitleBackgroundZoomLoop],
  );

  const titleBannerHeight = titleHeaderBackground ? 180 : 0;
  const titleBannerDisplayBackground: TitleHeaderBackground | null =
    titleBannerRenderedBackground ??
    (isTitleBannerImageLoading ? titleHeaderBackground : null);
  const showTitleTopActionButtons =
    (isTitleHovering ||
      (!!titleHeaderBackground && isTitleHeaderBannerHovering)) &&
    !showTitleEmojiPicker &&
    !showTitleBackgroundLibrary &&
    !isTitleBackgroundRemoving;

  return (
    <div
      className="cs-page-top"
      style={{ position: "relative", paddingTop: titleBannerHeight + 18 }}
    >
      {isPageInteractionLockOpen && (
        <div
          data-title-background-library-overlay="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2147483000,
            background: "transparent",
          }}
        />
      )}

      {!titleHeaderBackground && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: TOP_DIVIDER_Y,
            left: 0,
            right: 0,
            height: 0.5,
            background: "#e4e4e4",
            pointerEvents: "none",
            zIndex: 1,
          }}
        />
      )}

      {titleBannerDisplayBackground && (
        <div
          onMouseDown={(e) => {
            if (!isTitleBackgroundRepositionMode || !titleHeaderBackground)
              return;
            titleBannerDragStartRef.current = {
              x: e.clientX,
              y: e.clientY,
              startPos: { ...titleBannerDisplayBackground.position },
            };
            e.preventDefault();
          }}
          data-banner=""
          onFocus={() => setIsTitleHeaderBannerHovering(true)}
          onMouseEnter={() => setIsTitleHeaderBannerHovering(true)}
          onMouseLeave={() => setIsTitleHeaderBannerHovering(false)}
          style={{
            position: "absolute",
            top: TOP_DIVIDER_Y,
            left: "50%",
            width: "100vw",
            height: 180,
            opacity: 1,
            transformOrigin: "top center",
            transform: "translateX(-50%) scaleY(1)",
            backgroundImage:
              titleBannerDisplayBackground.type === "image"
                ? `url("${getTitleBackgroundImageUrl(titleBannerDisplayBackground.value)}")`
                : titleBannerDisplayBackground.value,
            backgroundSize:
              titleBannerDisplayBackground.type === "image"
                ? `${titleBannerDisplayBackground.zoom}%`
                : "100% 100%",
            backgroundPosition: `${titleBannerDisplayBackground.position.x}% ${titleBannerDisplayBackground.position.y}%`,
            boxSizing: "border-box",
            zIndex: showTitleBackgroundLibrary ? 2147483001 : 1,
            overflow: isTitleBackgroundRepositionMode ? "hidden" : "visible",
            cursor: isTitleBackgroundRepositionMode ? "grab" : "default",
            transition: "none",
            willChange: "auto",
            pointerEvents: "auto",
          }}
        >
          {isTitleBannerImageLoading && (
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 3,
                background: "rgba(255,255,255,0.4)",
                overflow: "hidden",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  width: "34%",
                  height: "100%",
                  background: "#2C2F2E",
                  borderRadius: 999,
                  animation: "loadingBarSlide 1.1s ease-in-out infinite",
                }}
              />
            </div>
          )}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(255,255,255,0.24)",
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "relative",
              height: "100%",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: 8,
              paddingBottom: 10,
              boxSizing: "border-box",
              opacity:
                isTitleHeaderBannerHovering ||
                isTitleBackgroundRepositionMode ||
                showTitleBackgroundLibrary
                  ? 1
                  : 0,
              transition: "opacity 0.15s ease",
            }}
          >
            {(!isTitleBackgroundRepositionMode
              ? [
                  {
                    key: "choose",
                    label: "Choose image",
                    onClick: handleToggleTitleBackgroundLibrary,
                    icon: (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <rect
                          x="3.5"
                          y="4.5"
                          width="17"
                          height="15"
                          rx="2.2"
                          stroke="currentColor"
                          strokeWidth="1.7"
                        />
                        <circle
                          cx="9"
                          cy="10"
                          r="1.8"
                          fill="currentColor"
                          fillOpacity="0.72"
                        />
                        <path
                          d="M5.8 16.4l4.3-4.3 3.2 3.2 2.8-2.8 2.1 2.1v2.1h-12.4z"
                          fill="currentColor"
                          fillOpacity="0.72"
                        />
                      </svg>
                    ),
                  },
                  {
                    key: "reposition",
                    label: "Reposition",
                    onClick: handleRepositionTitleBackground,
                    icon: (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M12 3l3 3h-2v4h4V8l3 3-3 3v-2h-4v4h2l-3 3-3-3h2v-4H7v2l-3-3 3-3v2h4V6H9l3-3z"
                          fill="currentColor"
                        />
                      </svg>
                    ),
                  },
                  {
                    key: "remove",
                    label: "Remove",
                    onClick: handleRemoveTitleBackground,
                    icon: (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <polyline
                          points="3 6 5 6 21 6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ),
                  },
                ]
              : [
                  {
                    key: "zoom-in",
                    label: "Zoom in",
                    onClick: () =>
                      adjustTitleBackgroundZoom(TITLE_BACKGROUND_ZOOM_STEP),
                    onMouseDown: () =>
                      startTitleBackgroundZoomLoop(TITLE_BACKGROUND_ZOOM_STEP),
                    onMouseUp: stopTitleBackgroundZoomLoop,
                    onMouseLeave: stopTitleBackgroundZoomLoop,
                    iconOnly: true,
                    icon: (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle
                          cx="11"
                          cy="11"
                          r="7"
                          stroke="currentColor"
                          strokeWidth="2"
                        />
                        <path
                          d="M8 11h6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        <path
                          d="M11 8v6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        <path
                          d="M21 21l-4.35-4.35"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    ),
                  },
                  {
                    key: "zoom-out",
                    label: "Zoom out",
                    onClick: () =>
                      adjustTitleBackgroundZoom(-TITLE_BACKGROUND_ZOOM_STEP),
                    onMouseDown: () =>
                      startTitleBackgroundZoomLoop(-TITLE_BACKGROUND_ZOOM_STEP),
                    onMouseUp: stopTitleBackgroundZoomLoop,
                    onMouseLeave: stopTitleBackgroundZoomLoop,
                    iconOnly: true,
                    icon: (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle
                          cx="11"
                          cy="11"
                          r="7"
                          stroke="currentColor"
                          strokeWidth="2"
                        />
                        <path
                          d="M8 11h6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        <path
                          d="M21 21l-4.35-4.35"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    ),
                  },
                  {
                    key: "save-pos",
                    label: "Save position",
                    onClick: handleSaveTitleBackgroundPosition,
                    icon: (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M20 6L9 17l-5-5"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ),
                  },
                  {
                    key: "cancel-pos",
                    label: "Cancel",
                    onClick: handleCancelTitleBackgroundPosition,
                    icon: (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M18 6L6 18M6 6l12 12"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ),
                  },
                ]
            ).map((action) =>
              action.key === "choose" && !isTitleBackgroundRepositionMode ? (
                <div
                  key={action.key}
                  data-title-background-library
                  style={{ position: "relative" }}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      action.onClick?.();
                    }}
                    data-title-background-library
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                    }}
                    style={{
                      height: 26,
                      minWidth: action.iconOnly ? 26 : undefined,
                      padding: action.iconOnly ? "0 6px" : "0 10px",
                      borderRadius: 6,
                      border: "none",
                      background: "#ffffff",
                      color: "#2C2F2E",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: action.iconOnly ? 0 : 6,
                      fontFamily: "Satoshi, Inter Variable, system-ui",
                      fontSize: 12,
                      fontWeight: 500,
                      cursor: "pointer",
                      transition:
                        "background 0.15s ease, border-color 0.15s ease, color 0.15s ease",
                    }}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      action.onMouseDown?.();
                    }}
                    onMouseUp={(e) => {
                      e.stopPropagation();
                      action.onMouseUp?.();
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#f0f0f0";
                    }}
                    onMouseLeave={(e) => {
                      action.onMouseLeave?.();
                      e.currentTarget.style.background = "#ffffff";
                      e.currentTarget.style.color = "#2C2F2E";
                    }}
                    aria-label={action.iconOnly ? action.label : undefined}
                  >
                    {action.icon}
                    {!action.iconOnly ? action.label : null}
                  </button>

                  <div
                    className="cover-library"
                    ref={titleBackgroundLibraryRef}
                    data-title-background-library
                    style={{
                      position: "absolute",
                      top: "calc(100% + 3px)",
                      left: 0,
                      width: "min(330px, 96vw)",
                      height: 360,
                      padding: 8,
                      borderRadius: 8,
                      border: "1px solid #e0e0e0",
                      background: "#fff",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                      zIndex: 2147483002,
                      opacity:
                        showTitleBackgroundLibrary &&
                        !isTitleBackgroundLibraryAnimatingOut
                          ? 1
                          : 0,
                      visibility: isTitleBackgroundLibraryMounted
                        ? "visible"
                        : "hidden",
                      pointerEvents:
                        showTitleBackgroundLibrary &&
                        !isTitleBackgroundLibraryAnimatingOut
                          ? "auto"
                          : "none",
                      transition: "opacity 180ms cubic-bezier(0.4,0.2,0.2,1)",
                      animation: "none",
                      boxSizing: "border-box",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        height: 34,
                        marginBottom: 8,
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          left: 0,
                          right: 0,
                          bottom: -1.5,
                          height: 1,
                          background: "#e0e0e0",
                          transform: "translateY(-0.5px)",
                        }}
                      />
                      <div
                        style={{
                          position: "relative",
                          width: "100%",
                          zIndex: 1,
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            bottom: -2.5,
                            left: 0,
                            width: "50%",
                            height: 3,
                            borderRadius: 999,
                            background: "#2C2F2E",
                            transform:
                              titleBackgroundLibraryTab === "suggestions"
                                ? "translateX(0)"
                                : "translateX(100%)",
                            transition:
                              "transform 180ms cubic-bezier(0.4,0.2,0.2,1)",
                          }}
                        />
                        <div style={{ display: "flex", alignItems: "center" }}>
                          <button
                            type="button"
                            onClick={() =>
                              setTitleBackgroundLibraryTab("suggestions")
                            }
                            style={{
                              width: "50%",
                              height: 30,
                              border: "none",
                              borderRadius: 6,
                              background: "transparent",
                              color:
                                titleBackgroundLibraryTab === "suggestions"
                                  ? "#2C2F2E"
                                  : "#666",
                              padding: 0,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontFamily: "Satoshi, Inter Variable, system-ui",
                              fontSize: 13,
                              fontWeight: 500,
                              cursor: "pointer",
                              transition: "color 0.15s ease",
                            }}
                          >
                            Suggestions
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTitleBackgroundLibraryTab("upload")
                            }
                            style={{
                              width: "50%",
                              height: 30,
                              border: "none",
                              borderRadius: 6,
                              background: "transparent",
                              color:
                                titleBackgroundLibraryTab === "upload"
                                  ? "#2C2F2E"
                                  : "#666",
                              padding: 0,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontFamily: "Satoshi, Inter Variable, system-ui",
                              fontSize: 13,
                              fontWeight: 500,
                              cursor: "pointer",
                              transition: "color 0.15s ease",
                            }}
                          >
                            Upload image
                          </button>
                        </div>
                      </div>
                    </div>

                    {titleBackgroundLibraryTab === "upload" ? (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "stretch",
                          height: "calc(100% - 43px)",
                        }}
                      >
                        <div
                          {...getTitleBackgroundUploadRootProps()}
                          data-title-background-library
                          style={{
                            width: "100%",
                            border: isTitleBackgroundUploadDragActive
                              ? "1px solid #2C2F2E"
                              : "1px dashed #d0d0d0",
                            borderRadius: 8,
                            background: "#fff",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                            transition:
                              "border-color 0.15s ease, background 0.15s ease",
                          }}
                        >
                          <input
                            {...getTitleBackgroundUploadInputProps()}
                            data-title-background-library
                          />
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                            style={{ color: "#2C2F2E" }}
                          >
                            <path
                              d="M12 16V8"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            <path
                              d="M9 11l3-3 3 3"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M4 16.5v1.2A2.3 2.3 0 006.3 20h11.4a2.3 2.3 0 002.3-2.3v-1.2"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                          </svg>
                          <div
                            style={{
                              fontFamily: "Satoshi, Inter Variable, system-ui",
                              fontSize: 13,
                              fontWeight: 500,
                              color: "#2C2F2E",
                            }}
                          >
                            {isTitleBackgroundUploadDragActive
                              ? "Drop image here"
                              : "Drag an image here"}
                          </div>
                          <div
                            style={{
                              fontFamily: "Satoshi, Inter Variable, system-ui",
                              fontSize: 11,
                              color: "#666",
                            }}
                          >
                            JPG, PNG, WebP
                          </div>
                          {isTitleBackgroundUploadLoading && (
                            <div
                              style={{
                                marginTop: 2,
                                width: 16,
                                height: 16,
                                borderRadius: "50%",
                                border: "2px solid #d0d0d0",
                                borderTopColor: "#2C2F2E",
                                animation: "spin 0.7s linear infinite",
                              }}
                            />
                          )}
                          <button
                            type="button"
                            data-title-background-library
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              openTitleBackgroundUploadDialog();
                            }}
                            style={{
                              marginTop: 4,
                              height: 28,
                              padding: "0 10px",
                              borderRadius: 8,
                              border: "1px solid #d0d0d0",
                              background: "#fff",
                              color: "#2C2F2E",
                              fontFamily: "Satoshi, Inter Variable, system-ui",
                              fontSize: 12,
                              fontWeight: 500,
                              cursor: "pointer",
                              transition:
                                "border-color 0.15s ease, background 0.15s ease",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = "#f8f8f8";
                              e.currentTarget.style.borderColor = "#b7b7b7";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = "#fff";
                              e.currentTarget.style.borderColor = "#d0d0d0";
                            }}
                          >
                            Choose file
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          position: "relative",
                          height: "calc(100% - 43px)",
                          width: "calc(100% + 8px)",
                          marginRight: -8,
                        }}
                      >
                        <div
                          className="title-background-library-scroll-area"
                          ref={titleBackgroundSuggestionsScrollRef}
                          style={{
                            height: "100%",
                            overflowY: "auto",
                            overflowX: "hidden",
                            width: "calc(100% + 4px)",
                            marginRight: -4,
                            paddingRight: 4,
                            boxSizing: "border-box",
                            overscrollBehavior: "contain",
                            scrollbarGutter: "stable",
                          }}
                        >
                          <div style={{ paddingLeft: 6, paddingRight: 6 }}>
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                color: "#2C2F2E",
                                marginBottom: 6,
                              }}
                            >
                              Colors and gradients
                            </div>
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(4, 1fr)",
                                gap: 6,
                                marginBottom: 10,
                              }}
                            >
                              {TITLE_BACKGROUND_COLOR_AND_GRADIENT_PRESETS.map(
                                (preset, idx) => (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    data-title-background-library
                                    onPointerDown={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                    }}
                                    onPointerUp={(e) => {
                                      e.stopPropagation();
                                    }}
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                    }}
                                    onMouseUp={(e) => {
                                      e.stopPropagation();
                                    }}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleSelectTitleBackgroundGradient(
                                        preset.value,
                                      );
                                    }}
                                    style={{
                                      height: 42,
                                      borderRadius: 6,
                                      border:
                                        titleHeaderBackground?.type ===
                                          "gradient" &&
                                        titleHeaderBackground.value ===
                                          preset.value
                                          ? "2px solid #2C2F2E"
                                          : "1px solid #e0e0e0",
                                      background:
                                        idx < 4 ? preset.preview : undefined,
                                      backgroundImage:
                                        idx >= 4 ? preset.preview : undefined,
                                      cursor: "pointer",
                                      overflow: "hidden",
                                    }}
                                    aria-label={
                                      idx < 4
                                        ? `Color ${idx + 1}`
                                        : `Gradient ${idx - 3}`
                                    }
                                  />
                                ),
                              )}
                            </div>

                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                color: "#2C2F2E",
                                marginTop: 10,
                                marginBottom: 6,
                              }}
                            >
                              Japanese woodblock prints
                            </div>
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(4, 1fr)",
                                gap: 6,
                              }}
                            >
                              {TITLE_BACKGROUND_JAPANESE_WOODBLOCK_PRINT.map(
                                (imagePath, idx) =>
                                  renderTitleBackgroundImageTile(
                                    imagePath,
                                    `Japanese Woodblock ${idx + 1}`,
                                  ),
                              )}
                            </div>

                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                color: "#2C2F2E",
                                marginTop: 10,
                                marginBottom: 6,
                              }}
                            >
                              William Morris
                            </div>
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(4, 1fr)",
                                gap: 6,
                              }}
                            >
                              {TITLE_BACKGROUND_WILLIAM_MORRIS_ARTS_AND_CRAFTS.map(
                                (imagePath, idx) =>
                                  renderTitleBackgroundImageTile(
                                    imagePath,
                                    `William Morris ${idx + 1}`,
                                  ),
                              )}
                            </div>
                          </div>
                        </div>
                        <div
                          ref={titleBackgroundSuggestionsScrollbarOverlayRef}
                          style={{
                            position: "absolute",
                            top: 0,
                            right: 1,
                            width: 3,
                            height: 0,
                            overflow: "hidden",
                            pointerEvents: "none",
                            zIndex: 13,
                            display: "none",
                          }}
                        >
                          <div
                            ref={titleBackgroundSuggestionsScrollbarThumbRef}
                            style={{
                              position: "absolute",
                              top: 0,
                              right: 0,
                              width: 3,
                              height: 0,
                              borderRadius: 2,
                              background: "rgba(0, 0, 0, 0.15)",
                              transform: "translateY(0px)",
                              willChange: "transform,height",
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <button
                  key={action.key}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    action.onClick?.();
                  }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                  }}
                  style={{
                    height: 26,
                    minWidth: action.iconOnly ? 26 : undefined,
                    padding: action.iconOnly ? "0 6px" : "0 10px",
                    borderRadius: 6,
                    border: "none",
                    background: "#ffffff",
                    color: "#2C2F2E",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: action.iconOnly ? 0 : 6,
                    fontFamily: "Satoshi, Inter Variable, system-ui",
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: "pointer",
                    transition:
                      "background 0.15s ease, border-color 0.15s ease, color 0.15s ease",
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    action.onMouseDown?.();
                  }}
                  onMouseUp={(e) => {
                    e.stopPropagation();
                    action.onMouseUp?.();
                  }}
                  onMouseEnter={(e) => {
                    if (
                      !isTitleBackgroundRepositionMode &&
                      action.key === "remove"
                    ) {
                      e.currentTarget.style.background = "#fde7e7";
                      e.currentTarget.style.color = "#f15555";
                      return;
                    }
                    e.currentTarget.style.background = "#f0f0f0";
                  }}
                  onMouseLeave={(e) => {
                    action.onMouseLeave?.();
                    e.currentTarget.style.background = "#ffffff";
                    e.currentTarget.style.color = "#2C2F2E";
                  }}
                  aria-label={action.iconOnly ? action.label : undefined}
                >
                  {action.icon}
                  {!action.iconOnly ? action.label : null}
                </button>
              ),
            )}
          </div>
        </div>
      )}

      {/* Page title field (main content area, below top divider) */}
      <div
        data-page-title-input="true"
        onMouseEnter={() => {
          if (Date.now() < titleHoverSuppressUntilRef.current) return;
          if (isPageHoverEffectsSuppressed) return;
          setIsTitleHovering(true);
        }}
        onMouseLeave={() => {
          if (Date.now() < titleHoverSuppressUntilRef.current) {
            setIsTitleHovering(false);
            return;
          }
          if (isPageHoverEffectsSuppressed) return;
          setIsTitleHovering(false);
        }}
        style={{
          width: "100%",
          padding: "30px 0 9px",
          boxSizing: "border-box",
          position: "relative",
        }}
      >
        <div
          data-page-title-input="true"
          style={{
            position: "absolute",
            top: -17.5,
            left: 0,
            right: 0,
            height: 22.5,
            background: "transparent",
            zIndex: 1,
          }}
        />

        <div
          data-title-actions=""
          data-page-title-input="true"
          style={{
            position: "absolute",
            top: -2,
            left: `calc(${titleLeftOffset}px - 2.5px)`,
            right: 0,
            display: "flex",
            alignItems: "center",
            gap: 8,
            minWidth: 0,
            overflow: "hidden",
            justifyContent: "flex-start",
            zIndex: 2,
            opacity: showTitleTopActionButtons ? 1 : 0,
            pointerEvents: showTitleTopActionButtons ? "auto" : "none",
            transition: "opacity 140ms cubic-bezier(0.4,0.2,0.2,1)",
          }}
        >
          {!titleEmoji && (
            <button
              type="button"
              data-page-title-input="true"
              data-title-emoji-trigger="true"
              onClick={() => setShowTitleEmojiPicker((prev) => !prev)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                height: 28,
                padding: "0 9px 0 3px",
                borderRadius: 6,
                border: "none",
                background: "transparent",
                color: "#888",
                transform: "translateX(-1px)",
                fontFamily: "Satoshi, Inter Variable, system-ui",
                fontSize: 14,
                fontWeight: 400,
                cursor: "pointer",
                minWidth: 0,
                maxWidth: "100%",
                overflow: "hidden",
                whiteSpace: "nowrap",
                flex: "0 1 auto",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "#2C2F2E";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "#888";
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ display: "block", flexShrink: 0 }}
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M9 10h.01" />
                <path d="M15 10h.01" />
                <path d="M8 14c1.2 1.3 2.6 2 4 2s2.8-.7 4-2" />
              </svg>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  display: "block",
                }}
              >
                Add icon
              </span>
            </button>
          )}

          {!titleHeaderBackground && (
            <button
              type="button"
              data-page-title-input="true"
              onClick={handleEnableTitleBackground}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                height: 28,
                padding: "0 9px 0 0",
                borderRadius: 6,
                border: "none",
                background: "transparent",
                color: "#888",
                transform: "translateX(-1px)",
                fontFamily: "Satoshi, Inter Variable, system-ui",
                fontSize: 14,
                fontWeight: 400,
                cursor: "pointer",
                minWidth: 0,
                maxWidth: "100%",
                overflow: "hidden",
                whiteSpace: "nowrap",
                flex: "0 1 auto",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "#2C2F2E";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "#888";
              }}
            >
              <svg
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                style={{
                  display: "block",
                  transform: "translateY(-1px)",
                  flexShrink: 0,
                }}
              >
                <rect
                  x="3.5"
                  y="4.5"
                  width="17"
                  height="15"
                  rx="2.2"
                  fill="#fff"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <circle cx="9" cy="10" r="1.8" fill="currentColor" />
                <path
                  d="M5.8 16.4l4.3-4.3 3.2 3.2 2.8-2.8 2.1 2.1v2.1h-12.4z"
                  fill="currentColor"
                />
              </svg>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  display: "block",
                }}
              >
                Add cover
              </span>
            </button>
          )}
        </div>

        <div
          data-page-title-input="true"
          data-title-input-row="true"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 6,
            width: "100%",
            marginLeft: `${titleLeftOffset}px`,
            transition: "margin-left 140ms cubic-bezier(0.4,0.2,0.2,1)",
          }}
        >
          {titleEmoji && (
            <button
              type="button"
              data-title-emoji-trigger="true"
              onClick={() => setShowTitleEmojiPicker((prev) => !prev)}
              aria-label="Change page icon"
              style={{
                width: 30,
                height: 30,
                border: "none",
                borderRadius: 6,
                background: "transparent",
                fontSize: 24,
                lineHeight: "24px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                padding: 0,
                marginTop: 6,
                marginLeft: -4,
                transition:
                  "filter 140ms cubic-bezier(0.4,0.2,0.2,1), opacity 140ms cubic-bezier(0.4,0.2,0.2,1)",
                filter: "none",
                opacity: 0.98,
                willChange: "filter",
                flexShrink: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.filter =
                  "drop-shadow(0 6px 14px rgba(0,0,0,0.26))";
                e.currentTarget.style.opacity = "1";
                const rect = e.currentTarget.getBoundingClientRect();
                setTitleEmojiTabTooltip({
                  x: rect.left + rect.width / 2,
                  y: rect.top,
                  text: "Change icon",
                });
              }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setTitleEmojiTabTooltip({
                  x: rect.left + rect.width / 2,
                  y: rect.top,
                  text: "Change icon",
                });
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.filter = "none";
                e.currentTarget.style.opacity = "0.98";
                setTitleEmojiTabTooltip(null);
              }}
            >
              {selectedTitleIconDef ? (
                <selectedTitleIconDef.Icon
                  size={24}
                  strokeWidth={2}
                  color="#2C2F2E"
                />
              ) : (
                titleEmoji
              )}
            </button>
          )}

          <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
            {pageTitle.trim().length === 0 && (
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  color: "#c2c2c2",
                  fontFamily: "Satoshi, Inter Variable, system-ui",
                  fontWeight: 600,
                  fontSize: 34,
                  lineHeight: "42px",
                  letterSpacing: "-0.01em",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  pointerEvents: "none",
                  userSelect: "none",
                  zIndex: 1,
                }}
              >
                Enter a title
              </div>
            )}
            <textarea
              ref={pageTitleRef}
              value={pageTitle}
              onChange={(e) => setPageTitle(e.target.value)}
              onKeyDown={handleTitleKeyDown}
              onInput={(e) => {
                const el = e.currentTarget;
                el.style.height = "0px";
                el.style.height = `${Math.max(52, el.scrollHeight)}px`;
              }}
              placeholder=""
              aria-label="Page title"
              className="page-title-input"
              data-page-title-input="true"
              rows={1}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              data-gramm="false"
              data-gramm_editor="false"
              data-enable-grammarly="false"
              style={{
                display: "block",
                width: "100%",
                margin: 0,
                border: "none",
                outline: "none",
                background: "transparent",
                color: "#2C2F2E",
                fontFamily: "Satoshi, Inter Variable, system-ui",
                fontWeight: 600,
                fontSize: 34,
                lineHeight: "42px",
                letterSpacing: "-0.01em",
                padding: "0 0 14px 0",
                textIndent: 0,
                boxSizing: "border-box",
                appearance: "none",
                WebkitAppearance: "none",
                resize: "none",
                overflow: "hidden",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                position: "relative",
                zIndex: 2,
              }}
            />
          </div>
        </div>

        {showTitleEmojiPicker && (
          <div
            ref={titleEmojiPickerRef}
            data-title-emoji-picker="true"
            data-page-title-input="true"
            style={{
              position: "absolute",
              top: "calc(100% + 4px)",
              width: "min(360px, 96vw)",
              left: "min(0px, (100% - min(360px, 96vw)) / 2)",
              height: 334,
              background: "#fff",
              border: "1px solid #e0e0e0",
              borderRadius: 8,
              boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
              zIndex: 2147483002,
              padding: 8,
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              opacity: 0,
              transform: "scale(0.96)",
              animation: "fadeScale 140ms cubic-bezier(0.4,0.2,0.2,1) forwards",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                height: 34,
                marginBottom: 6,
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: -1.5,
                  height: 1,
                  background: "#e0e0e0",
                  transform: "translateY(-0.5px)",
                }}
              />
              <div style={{ position: "relative", width: 194, zIndex: 1 }}>
                <div
                  style={{
                    position: "absolute",
                    bottom: -2.5,
                    left: 0,
                    width: 97,
                    height: 2.5,
                    borderRadius: 999,
                    background: "#2C2F2E",
                    transform:
                      titlePickerMode === "emojis"
                        ? "translateX(0)"
                        : "translateX(97px)",
                    transition: "transform 180ms cubic-bezier(0.4,0.2,0.2,1)",
                  }}
                />
                <div style={{ display: "flex", alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => setTitlePickerMode("emojis")}
                    style={{
                      width: 97,
                      height: 30,
                      border: "none",
                      borderRadius: 6,
                      background: "transparent",
                      color: titlePickerMode === "emojis" ? "#2C2F2E" : "#666",
                      padding: 0,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: "Satoshi, Inter Variable, system-ui",
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: "pointer",
                      transition: "color 0.15s ease",
                    }}
                  >
                    Emojis
                  </button>
                  <button
                    type="button"
                    onClick={() => setTitlePickerMode("icons")}
                    style={{
                      width: 97,
                      height: 30,
                      border: "none",
                      borderRadius: 6,
                      background: "transparent",
                      color: titlePickerMode === "icons" ? "#2C2F2E" : "#666",
                      padding: 0,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: "Satoshi, Inter Variable, system-ui",
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: "pointer",
                      transition: "color 0.15s ease",
                    }}
                  >
                    Icons
                  </button>
                </div>
              </div>

              {titleEmoji && (
                <button
                  type="button"
                  onClick={handleRemoveTitleEmoji}
                  style={{
                    height: 26,
                    border: "none",
                    borderRadius: 6,
                    background: "transparent",
                    color: "#666",
                    padding: "0 10px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    fontFamily: "Satoshi, Inter Variable, system-ui",
                    fontSize: 13,
                    fontWeight: 500,
                    lineHeight: 1,
                    cursor: "pointer",
                    transform: "translateY(-1px)",
                    transition: "background 0.15s ease, color 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background =
                      "rgba(239, 68, 68, 0.12)";
                    e.currentTarget.style.color = "#ef4444";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.color = "#666";
                  }}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    style={{
                      display: "block",
                      transform: "translateY(-1px)",
                      flexShrink: 0,
                    }}
                  >
                    <polyline
                      points="3 6 5 6 21 6"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Remove
                </button>
              )}
            </div>

            <div style={{ marginBottom: 8 }} />

            <div
              style={{
                position: "relative",
                flex: 1,
                minHeight: 0,
                width: "calc(100% + 8px)",
                marginRight: -8,
              }}
            >
              {titlePickerMode === "emojis" ? (
                <div
                  className="title-picker-scroll-area title-icon-dropdown-scroll-area"
                  ref={titleEmojiGridRef}
                  onScroll={updateTitleEmojiGridFade}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(8, 1fr)",
                    gap: 4,
                    height: "100%",
                    minHeight: 0,
                    overflowY: "auto",
                    overflowX: "hidden",
                    position: "relative",
                    width: "calc(100% + 4px)",
                    marginRight: -4,
                    paddingRight: 4,
                    paddingTop: 2,
                    paddingBottom: 6,
                    scrollbarWidth: "none",
                    msOverflowStyle: "none",
                  }}
                >
                  {showTitleSkinToneControls && (
                    <>
                      <div
                        style={{
                          gridColumn: "1 / -1",
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#444",
                          padding: "0 4px",
                          marginBottom: 3,
                        }}
                      >
                        Skin tone
                      </div>
                      {EMOJI_SKIN_TONE_OPTIONS.map((tone) => (
                        <button
                          key={`title-tone-grid-${tone.value}`}
                          type="button"
                          onClick={() => setTitleEmojiSkinTone(tone.value)}
                          aria-label={tone.label}
                          style={{
                            width: 36,
                            height: 36,
                            border: "none",
                            borderRadius: 6,
                            background:
                              titleEmojiSkinTone === tone.value
                                ? "#f2f2f2"
                                : "transparent",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            fontSize: 22,
                            transition: "background 0.15s ease",
                          }}
                          onMouseEnter={(e) => {
                            const rect =
                              e.currentTarget.getBoundingClientRect();
                            setTitleEmojiTabTooltip({
                              x: rect.left + rect.width / 2,
                              y: rect.top,
                              text: tone.label,
                            });
                            if (titleEmojiSkinTone !== tone.value)
                              e.currentTarget.style.background = "#f2f2f2";
                          }}
                          onMouseLeave={(e) => {
                            setTitleEmojiTabTooltip(null);
                            e.currentTarget.style.background =
                              titleEmojiSkinTone === tone.value
                                ? "#f2f2f2"
                                : "transparent";
                          }}
                        >
                          {tone.preview}
                        </button>
                      ))}
                    </>
                  )}

                  {showRecentInTitleSmileys && (
                    <div
                      style={{
                        gridColumn: "1 / -1",
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#444",
                        padding: "0 4px",
                        marginBottom: 3,
                      }}
                    >
                      Recently used
                    </div>
                  )}

                  {showRecentInTitleSmileys &&
                    filteredRecentTitleEmojis.map(
                      (emoji: string, i: number) => (
                        <button
                          key={`title-recent-${emoji}-${i}`}
                          type="button"
                          onClick={() => handleSelectTitleEmoji(emoji)}
                          aria-label={getEmojiTooltipLabel(emoji)}
                          style={{
                            width: 36,
                            height: 36,
                            border: "none",
                            borderRadius: 6,
                            background: "transparent",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            fontSize: 22,
                            transition: "background 0.15s ease",
                          }}
                          onMouseEnter={(e) => {
                            const rect =
                              e.currentTarget.getBoundingClientRect();
                            setTitleEmojiTabTooltip({
                              x: rect.left + rect.width / 2,
                              y: rect.top,
                              text: getEmojiTooltipLabel(emoji),
                            });
                            e.currentTarget.style.background = "#f2f2f2";
                          }}
                          onMouseLeave={(e) => {
                            setTitleEmojiTabTooltip(null);
                            e.currentTarget.style.background = "transparent";
                          }}
                        >
                          {emoji}
                        </button>
                      ),
                    )}

                  {showRecentInTitleSmileys && (
                    <div
                      style={{
                        gridColumn: "1 / -1",
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#444",
                        padding: "2px 4px 0",
                        marginTop: 2,
                        marginBottom: 3,
                      }}
                    >
                      People
                    </div>
                  )}

                  {titleCategoryEmojisWithoutRecent.map(
                    (emoji: string, i: number) => {
                      const displayEmoji = emojiSupportsSkinTone(emoji)
                        ? applyEmojiSkinTone(emoji, titleEmojiSkinTone)
                        : emoji;
                      return (
                        <button
                          key={`${titleEmojiCategory}-${emoji}-${i}`}
                          type="button"
                          onClick={() => handleSelectTitleEmoji(emoji)}
                          aria-label={getEmojiTooltipLabel(displayEmoji)}
                          style={{
                            width: 36,
                            height: 36,
                            border: "none",
                            borderRadius: 6,
                            background: "transparent",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            fontSize: 22,
                            transition: "background 0.15s ease",
                          }}
                          onMouseEnter={(e) => {
                            const rect =
                              e.currentTarget.getBoundingClientRect();
                            setTitleEmojiTabTooltip({
                              x: rect.left + rect.width / 2,
                              y: rect.top,
                              text: getEmojiTooltipLabel(displayEmoji),
                            });
                            e.currentTarget.style.background = "#f2f2f2";
                          }}
                          onMouseLeave={(e) => {
                            setTitleEmojiTabTooltip(null);
                            e.currentTarget.style.background = "transparent";
                          }}
                        >
                          {displayEmoji}
                        </button>
                      );
                    },
                  )}
                </div>
              ) : (
                <div
                  className="title-picker-scroll-area title-icon-dropdown-scroll-area"
                  ref={titleEmojiGridRef}
                  onScroll={updateTitleEmojiGridFade}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(8, 1fr)",
                    gap: 4,
                    height: "100%",
                    minHeight: 0,
                    overflowY: "auto",
                    overflowX: "hidden",
                    position: "relative",
                    width: "calc(100% + 4px)",
                    marginRight: -4,
                    paddingRight: 4,
                    paddingTop: 2,
                    paddingBottom: 6,
                    scrollbarWidth: "none",
                    msOverflowStyle: "none",
                  }}
                >
                  {TITLE_LIBRARY_ICONS.map((icon) => (
                    <button
                      key={`title-icon-${icon.id}`}
                      type="button"
                      onClick={() => handleSelectTitleIcon(icon.id)}
                      aria-label={icon.label}
                      style={{
                        width: 36,
                        height: 36,
                        border: "none",
                        borderRadius: 6,
                        background:
                          selectedTitleIconId === icon.id
                            ? "#f2f2f2"
                            : "transparent",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        transition: "background 0.15s ease",
                      }}
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setTitleEmojiTabTooltip({
                          x: rect.left + rect.width / 2,
                          y: rect.top,
                          text: icon.label,
                        });
                        e.currentTarget.style.background = "#f2f2f2";
                      }}
                      onMouseLeave={(e) => {
                        setTitleEmojiTabTooltip(null);
                        e.currentTarget.style.background =
                          selectedTitleIconId === icon.id
                            ? "#f2f2f2"
                            : "transparent";
                      }}
                    >
                      <icon.Icon size={22} strokeWidth={2} color="#2C2F2E" />
                    </button>
                  ))}
                </div>
              )}
              <div
                ref={titleEmojiScrollbarOverlayRef}
                style={{
                  position: "absolute",
                  top: 0,
                  right: 1,
                  width: 3,
                  height: 0,
                  overflow: "hidden",
                  pointerEvents: "none",
                  zIndex: 13,
                  display: "none",
                }}
              >
                <div
                  ref={titleEmojiScrollbarThumbRef}
                  style={{
                    position: "absolute",
                    top: 0,
                    right: 0,
                    width: 3,
                    height: 0,
                    borderRadius: 2,
                    background: "rgba(0, 0, 0, 0.15)",
                    transform: "translateY(0px)",
                    willChange: "transform,height",
                  }}
                />
              </div>
              <div
                style={{
                  position: "sticky",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 24,
                  marginTop: -24,
                  background:
                    "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,1) 100%)",
                  pointerEvents: "none",
                  borderRadius: "0 0 6px 6px",
                  opacity: isTitleEmojiGridAtBottom ? 0 : 1,
                  transition: "opacity 0.15s ease",
                }}
              />
            </div>

            {titlePickerMode === "emojis" && (
              <div
                style={{
                  height: 42,
                  borderTop: "1px solid #e0e0e0",
                  paddingTop: 8,
                  marginTop: 4,
                  boxSizing: "border-box",
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(8, 1fr)",
                    gap: 4,
                  }}
                >
                  {EMOJI_CATEGORY_TABS.map(
                    (cat: { id: string; icon: string; title: string }) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setTitleEmojiCategory(cat.id)}
                        aria-label={cat.title}
                        style={{
                          width: "100%",
                          height: 30,
                          padding: 0,
                          border: "none",
                          borderRadius: 6,
                          background:
                            titleEmojiCategory === cat.id
                              ? "#f2f2f2"
                              : "transparent",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 0,
                          cursor: "pointer",
                          fontSize: 16,
                          transition: "background 0.15s ease",
                        }}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setTitleEmojiTabTooltip({
                            x: rect.left + rect.width / 2,
                            y: rect.top,
                            text: cat.title,
                          });
                          if (titleEmojiCategory !== cat.id)
                            e.currentTarget.style.background = "#f2f2f2";
                        }}
                        onMouseLeave={(e) => {
                          setTitleEmojiTabTooltip(null);
                          e.currentTarget.style.background =
                            titleEmojiCategory === cat.id
                              ? "#f2f2f2"
                              : "transparent";
                        }}
                      >
                        {cat.icon}
                      </button>
                    ),
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {titleEmojiTabTooltip &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              style={{
                position: "fixed",
                left: titleEmojiTabTooltip.x,
                top: titleEmojiTabTooltip.y - 3,
                transform: "translate(-50%, -100%)",
                background: "#2C2F2E",
                color: "#fff",
                fontSize: 10,
                fontWeight: 500,
                fontFamily: "Satoshi, Inter Variable, system-ui",
                padding: "4px 8px",
                borderRadius: 4,
                whiteSpace: "nowrap",
                zIndex: 2147483640,
                boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
                pointerEvents: "none",
              }}
            >
              {titleEmojiTabTooltip.text}
            </div>,
            document.body,
          )}
      </div>
    </div>
  );
}
