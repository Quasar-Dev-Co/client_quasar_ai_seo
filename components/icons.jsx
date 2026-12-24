// Lucide icons, the same set as the main app (quasaraiseo). Pages use <Icon name="..." />; sizes and colours come from .icon in globals.css.
import {
  ArrowDown, ArrowRight, ArrowUp, Bell, ChartColumn, Check, ChevronDown, ChevronRight, EllipsisVertical, CircleHelp, Clock, Download, ExternalLink, Eye, EyeOff,
  FileText, Globe, House, Info, KeyRound, LayoutGrid, Lock, LogOut, Mail, MessageSquare, Minus, Moon, MousePointerClick, Newspaper, Pencil,
  Plus, Search, Send, Share, Sparkles, SquarePlus, Sun, Target, User, Users, WifiOff, Wrench, X,
} from "lucide-react";

const ICONS = {
  home: House, chart: ChartColumn, news: Newspaper, wrench: Wrench, chat: MessageSquare, grid: LayoutGrid, sparkles: Sparkles,
  eye: Eye, mouse: MousePointerClick, plus: Plus, check: Check, clock: Clock, minus: Minus, up: ArrowUp, down: ArrowDown,
  arrowR: ArrowRight, x: X, info: Info, chev: ChevronRight, chevD: ChevronDown, send: Send, file: FileText, ext: ExternalLink,
  pencil: Pencil, help: CircleHelp, search: Search, target: Target, download: Download, share: Share, plusSquare: SquarePlus,
  logout: LogOut, moon: Moon, sun: Sun, mail: Mail, lock: Lock, eyeOff: EyeOff, more: EllipsisVertical, user: User, users: Users, globe: Globe, key: KeyRound, wifiOff: WifiOff, bell: Bell,
};

export function Icon({ name, className = "" }) {
  const Shape = ICONS[name];
  return Shape ? <Shape className={"icon " + className} aria-hidden="true" /> : null;
}
