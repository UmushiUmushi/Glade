// Icons. Every id the shared screens use has a drawing in the shared open-source set (Lucide), so
// a game works with no icons of its own. A game may draw its own version of any icon (an SVG file
// in its `ui` package); <Icon> uses that instead. Drawings by people, never by AI (docs/ui).

import {
  ArrowUpDown,
  BookOpen,
  Bug,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDashed,
  CircleX,
  Code,
  Coffee,
  Copy,
  Download,
  Ellipsis,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck,
  FileExclamationPoint,
  FilePlus,
  FileText,
  Flag,
  Folder,
  Globe,
  Grid3x3,
  Hand,
  House,
  Info,
  Keyboard,
  Lasso,
  Layers,
  Leaf,
  Library,
  Link,
  LoaderCircle,
  Lock,
  LogIn,
  LogOut,
  Maximize2,
  Menu,
  MessageSquareWarning,
  Minimize2,
  Minus,
  Moon,
  MousePointer2,
  Navigation2,
  Package,
  PaintBucket,
  Paintbrush,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Scan,
  Scissors,
  Search,
  Settings,
  Share2,
  Shield,
  SlidersHorizontal,
  Snowflake,
  SquareDashed,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
  User,
  WandSparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";

/** The shared set: an id for every icon a shared screen uses. */
export const SHARED_ICONS = {
  alert: TriangleAlert,
  book: BookOpen,
  brush: Paintbrush,
  bug: Bug,
  check: Check,
  "chevron-down": ChevronDown,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "chevron-up": ChevronUp,
  clear: CircleX,
  close: X,
  code: Code,
  coffee: Coffee,
  copy: Copy,
  cut: Scissors,
  download: Download,
  eraser: Eraser,
  external: ExternalLink,
  eye: Eye,
  "eye-off": EyeOff,
  "file-alert": FileExclamationPoint,
  "file-check": FileCheck,
  "file-text": FileText,
  fill: PaintBucket,
  filter: SlidersHorizontal,
  fit: Scan,
  folder: Folder,
  globe: Globe,
  grab: Hand,
  grid: Grid3x3,
  home: House,
  info: Info,
  keyboard: Keyboard,
  lasso: Lasso,
  layers: Layers,
  leaf: Leaf,
  library: Library,
  link: Link,
  loader: LoaderCircle,
  lock: Lock,
  "log-in": LogIn,
  "log-out": LogOut,
  magic: WandSparkles,
  maximize: Maximize2,
  menu: Menu,
  minimize: Minimize2,
  minus: Minus,
  moon: Moon,
  more: Ellipsis,
  "new-file": FilePlus,
  north: Navigation2,
  pack: Package,
  palette: Palette,
  pencil: Pencil,
  plus: Plus,
  pointer: MousePointer2,
  redo: Redo2,
  flag: Flag,
  report: MessageSquareWarning,
  "rotate-left": RotateCcw,
  "rotate-right": RotateCw,
  ruler: Ruler,
  save: Save,
  search: Search,
  "select-circle": CircleDashed,
  "select-rect": SquareDashed,
  settings: Settings,
  share: Share2,
  shield: Shield,
  snow: Snowflake,
  sort: ArrowUpDown,
  sun: Sun,
  sunrise: Sunrise,
  sunset: Sunset,
  trash: Trash2,
  undo: Undo2,
  upload: Upload,
  user: User,
} satisfies Record<string, LucideIcon>;

export type SharedIconId = keyof typeof SHARED_ICONS;

/** A shared id, or one a game adds for its own screens (a mode, a layer). */
export type IconId = SharedIconId | (string & {});

/** A game's own drawings: icon id → the SVG file's text. */
export type GameIcons = Readonly<Record<string, string>>;

const IconContext = createContext<GameIcons>({});

export function IconProvider(props: { icons: GameIcons; children: ReactNode }) {
  return <IconContext.Provider value={props.icons}>{props.children}</IconContext.Provider>;
}

/** Whether an id has a drawing: the game's own, or the shared set's. */
export function iconResolves(id: string, gameIcons: GameIcons): boolean {
  return id in gameIcons || id in SHARED_ICONS;
}

export interface IconProps {
  id: IconId;
  /** Width and height in interface pixels (the theme root's `--u`). */
  size?: number;
  /** Line weight for shared icons, which follow the text colour. */
  strokeWidth?: number;
}

/** An icon, for decoration: the control around it carries the name. Unknown ids draw nothing. */
export function Icon({ id, size = 20, strokeWidth = 2.4 }: IconProps) {
  const own = useContext(IconContext)[id];
  const box = { width: `calc(${size} * var(--u, 1px))`, height: `calc(${size} * var(--u, 1px))` };
  if (own) {
    return (
      <span
        className="glade-icon"
        aria-hidden="true"
        style={box}
        // A game's own SVG file from its repo, never content a user sent.
        dangerouslySetInnerHTML={{ __html: own }}
      />
    );
  }
  const Shared = (SHARED_ICONS as Record<string, LucideIcon>)[id];
  if (!Shared) return null;
  return (
    <Shared
      className="glade-icon"
      aria-hidden="true"
      size={size}
      style={box}
      strokeWidth={strokeWidth}
      absoluteStrokeWidth={false}
    />
  );
}
