// Icones do lucide-react decorados para leitor de tela (item 218 / etapa 129).
//
// O lucide-react 0.462 nao marca o <svg> como decorativo; quem nao passa
// `aria-label`, `aria-labelledby`, `role` nem filhos acabava anunciado como
// "grafico" generico em cada botao e item de menu. Em vez de marcar 1.500 usos
// em 250 arquivos (e esquecer os novos), o `vite.config.ts` e o `vitest.config.ts`
// redirecionam o specifier `lucide-react` para este modulo: os icones usados em
// `src/` chegam ja com `aria-hidden="true"` quando sao decorativos, e quem tem
// rotulo proprio continua exposto ao leitor de tela.
//
// O import real vem de `lucide-react/dist/esm/lucide-react.js` (tipos em
// `src/types/lucide-react-real.d.ts`) para nao cair no proprio redirecionamento.
import * as React from "react";
import {
  Accessibility as AccessibilityReal,
  Activity as ActivityReal,
  AlertCircle as AlertCircleReal,
  AlertOctagon as AlertOctagonReal,
  AlertTriangle as AlertTriangleReal,
  Archive as ArchiveReal,
  ArrowDown as ArrowDownReal,
  ArrowDownLeft as ArrowDownLeftReal,
  ArrowDownRight as ArrowDownRightReal,
  ArrowLeft as ArrowLeftReal,
  ArrowRight as ArrowRightReal,
  ArrowRightLeft as ArrowRightLeftReal,
  ArrowUp as ArrowUpReal,
  ArrowUpRight as ArrowUpRightReal,
  Award as AwardReal,
  BadgeCheck as BadgeCheckReal,
  Ban as BanReal,
  BarChart3 as BarChart3Real,
  Bell as BellReal,
  BellOff as BellOffReal,
  BellRing as BellRingReal,
  Bike as BikeReal,
  Bookmark as BookmarkReal,
  Bot as BotReal,
  Brain as BrainReal,
  Briefcase as BriefcaseReal,
  Bug as BugReal,
  Building2 as Building2Real,
  Calendar as CalendarReal,
  CalendarClock as CalendarClockReal,
  CalendarIcon as CalendarIconReal,
  CalendarRange as CalendarRangeReal,
  Camera as CameraReal,
  Car as CarReal,
  Check as CheckReal,
  CheckCheck as CheckCheckReal,
  CheckCircle as CheckCircleReal,
  CheckCircle2 as CheckCircle2Real,
  ChevronDown as ChevronDownReal,
  ChevronLeft as ChevronLeftReal,
  ChevronRight as ChevronRightReal,
  ChevronUp as ChevronUpReal,
  Circle as CircleReal,
  ClipboardCheck as ClipboardCheckReal,
  Clock as ClockReal,
  Coins as CoinsReal,
  Command as CommandReal,
  Compass as CompassReal,
  Contact as ContactReal,
  Copy as CopyReal,
  Crosshair as CrosshairReal,
  Crown as CrownReal,
  Database as DatabaseReal,
  DollarSign as DollarSignReal,
  Download as DownloadReal,
  Edit as EditReal,
  Edit2 as Edit2Real,
  ExternalLink as ExternalLinkReal,
  Eye as EyeReal,
  EyeOff as EyeOffReal,
  FileBarChart as FileBarChartReal,
  FileDown as FileDownReal,
  FileJson as FileJsonReal,
  FileSpreadsheet as FileSpreadsheetReal,
  FileText as FileTextReal,
  FileWarning as FileWarningReal,
  Filter as FilterReal,
  Fingerprint as FingerprintReal,
  Flame as FlameReal,
  Gauge as GaugeReal,
  Globe as GlobeReal,
  GripVertical as GripVerticalReal,
  Hand as HandReal,
  HardDrive as HardDriveReal,
  Hash as HashReal,
  HelpCircle as HelpCircleReal,
  History as HistoryReal,
  Home as HomeReal,
  Hourglass as HourglassReal,
  Image as ImageReal,
  Info as InfoReal,
  Key as KeyReal,
  KeyRound as KeyRoundReal,
  Keyboard as KeyboardReal,
  Languages as LanguagesReal,
  Laptop as LaptopReal,
  Layers as LayersReal,
  LayoutDashboard as LayoutDashboardReal,
  LayoutGrid as LayoutGridReal,
  Lightbulb as LightbulbReal,
  Link2 as Link2Real,
  List as ListReal,
  ListFilter as ListFilterReal,
  Loader2 as Loader2Real,
  Lock as LockReal,
  LogOut as LogOutReal,
  Mail as MailReal,
  Map as MapReal,
  MapPin as MapPinReal,
  MapPinOff as MapPinOffReal,
  Maximize2 as Maximize2Real,
  Medal as MedalReal,
  Menu as MenuReal,
  MessageCircle as MessageCircleReal,
  MessageSquare as MessageSquareReal,
  MessagesSquare as MessagesSquareReal,
  Minimize2 as Minimize2Real,
  Minus as MinusReal,
  Monitor as MonitorReal,
  Moon as MoonReal,
  MoreHorizontal as MoreHorizontalReal,
  MoreVertical as MoreVerticalReal,
  MousePointerClick as MousePointerClickReal,
  Music as MusicReal,
  Navigation as NavigationReal,
  Network as NetworkReal,
  Package as PackageReal,
  PackageCheck as PackageCheckReal,
  PackageSearch as PackageSearchReal,
  Palette as PaletteReal,
  Pause as PauseReal,
  Pencil as PencilReal,
  PencilLine as PencilLineReal,
  Phone as PhoneReal,
  PhoneCall as PhoneCallReal,
  PhoneOff as PhoneOffReal,
  Play as PlayReal,
  PlugZap as PlugZapReal,
  Plus as PlusReal,
  Power as PowerReal,
  PowerOff as PowerOffReal,
  Printer as PrinterReal,
  Radar as RadarReal,
  Radio as RadioReal,
  Receipt as ReceiptReal,
  RefreshCw as RefreshCwReal,
  Repeat as RepeatReal,
  RotateCcw as RotateCcwReal,
  Route as RouteReal,
  Ruler as RulerReal,
  Satellite as SatelliteReal,
  Save as SaveReal,
  Scale as ScaleReal,
  Search as SearchReal,
  Send as SendReal,
  SendHorizonal as SendHorizonalReal,
  Server as ServerReal,
  Settings as SettingsReal,
  Settings2 as Settings2Real,
  Share2 as Share2Real,
  Sheet as SheetReal,
  Shield as ShieldReal,
  ShieldAlert as ShieldAlertReal,
  ShieldCheck as ShieldCheckReal,
  ShieldOff as ShieldOffReal,
  ShieldQuestion as ShieldQuestionReal,
  ShieldX as ShieldXReal,
  ShoppingBag as ShoppingBagReal,
  Smartphone as SmartphoneReal,
  Sparkles as SparklesReal,
  Square as SquareReal,
  Star as StarReal,
  Sun as SunReal,
  Target as TargetReal,
  Terminal as TerminalReal,
  Ticket as TicketReal,
  Timer as TimerReal,
  TrafficCone as TrafficConeReal,
  Trash2 as Trash2Real,
  TrendingDown as TrendingDownReal,
  TrendingUp as TrendingUpReal,
  Trophy as TrophyReal,
  Truck as TruckReal,
  Undo2 as Undo2Real,
  Unlink as UnlinkReal,
  Upload as UploadReal,
  User as UserReal,
  UserCog as UserCogReal,
  UserMinus as UserMinusReal,
  UserPlus as UserPlusReal,
  UserRound as UserRoundReal,
  UserX as UserXReal,
  Users as UsersReal,
  Volume2 as Volume2Real,
  VolumeX as VolumeXReal,
  Wallet as WalletReal,
  Warehouse as WarehouseReal,
  Waypoints as WaypointsReal,
  Webhook as WebhookReal,
  Weight as WeightReal,
  Wifi as WifiReal,
  WifiOff as WifiOffReal,
  X as XReal,
  XCircle as XCircleReal,
  Zap as ZapReal
} from "lucide-react/dist/esm/lucide-react.js";
// Reexporta o resto do pacote (so componentes e utilitarios de icone, nao ha
// outro tipo de export no modulo real).
// eslint-disable-next-line react-refresh/only-export-components
export * from "lucide-react/dist/esm/lucide-react.js";

// O lucide-react 0.462 nao exporta `LucideIcon` (o `.d.ts` declara o tipo sem
// exportar). Quem importa o tipo continua apontando para `lucide-react`, que
// o tsconfig resolve para este modulo.
export interface LucideProps extends Partial<React.SVGProps<SVGSVGElement>> {
  size?: string | number;
  absoluteStrokeWidth?: boolean;
}
export type LucideIcon = React.ForwardRefExoticComponent<
  Omit<LucideProps, "ref"> & React.RefAttributes<SVGSVGElement>
>;

/** Um icone so e decorativo quando nao carrega rotulo proprio. */
function decorar(Icone: LucideIcon): LucideIcon {
  const Decorado = React.forwardRef<SVGSVGElement, React.ComponentProps<LucideIcon>>(
    function IconeDecorativo(props, ref) {
      const rotulado =
        props["aria-label"] != null ||
        props["aria-labelledby"] != null ||
        props.role != null ||
        props.children != null;
      const ariaHidden =
        props["aria-hidden"] !== undefined ? props["aria-hidden"] : rotulado ? undefined : true;
      return <Icone {...props} ref={ref} aria-hidden={ariaHidden} />;
    },
  );
  Decorado.displayName = Icone.displayName ?? "IconeLucide";
  return Decorado as LucideIcon;
}

export const Accessibility: LucideIcon = decorar(AccessibilityReal);
export const Activity: LucideIcon = decorar(ActivityReal);
export const AlertCircle: LucideIcon = decorar(AlertCircleReal);
export const AlertOctagon: LucideIcon = decorar(AlertOctagonReal);
export const AlertTriangle: LucideIcon = decorar(AlertTriangleReal);
export const Archive: LucideIcon = decorar(ArchiveReal);
export const ArrowDown: LucideIcon = decorar(ArrowDownReal);
export const ArrowDownLeft: LucideIcon = decorar(ArrowDownLeftReal);
export const ArrowDownRight: LucideIcon = decorar(ArrowDownRightReal);
export const ArrowLeft: LucideIcon = decorar(ArrowLeftReal);
export const ArrowRight: LucideIcon = decorar(ArrowRightReal);
export const ArrowRightLeft: LucideIcon = decorar(ArrowRightLeftReal);
export const ArrowUp: LucideIcon = decorar(ArrowUpReal);
export const ArrowUpRight: LucideIcon = decorar(ArrowUpRightReal);
export const Award: LucideIcon = decorar(AwardReal);
export const BadgeCheck: LucideIcon = decorar(BadgeCheckReal);
export const Ban: LucideIcon = decorar(BanReal);
export const BarChart3: LucideIcon = decorar(BarChart3Real);
export const Bell: LucideIcon = decorar(BellReal);
export const BellOff: LucideIcon = decorar(BellOffReal);
export const BellRing: LucideIcon = decorar(BellRingReal);
export const Bike: LucideIcon = decorar(BikeReal);
export const Bookmark: LucideIcon = decorar(BookmarkReal);
export const Bot: LucideIcon = decorar(BotReal);
export const Brain: LucideIcon = decorar(BrainReal);
export const Briefcase: LucideIcon = decorar(BriefcaseReal);
export const Bug: LucideIcon = decorar(BugReal);
export const Building2: LucideIcon = decorar(Building2Real);
export const Calendar: LucideIcon = decorar(CalendarReal);
export const CalendarClock: LucideIcon = decorar(CalendarClockReal);
export const CalendarIcon: LucideIcon = decorar(CalendarIconReal);
export const CalendarRange: LucideIcon = decorar(CalendarRangeReal);
export const Camera: LucideIcon = decorar(CameraReal);
export const Car: LucideIcon = decorar(CarReal);
export const Check: LucideIcon = decorar(CheckReal);
export const CheckCheck: LucideIcon = decorar(CheckCheckReal);
export const CheckCircle: LucideIcon = decorar(CheckCircleReal);
export const CheckCircle2: LucideIcon = decorar(CheckCircle2Real);
export const ChevronDown: LucideIcon = decorar(ChevronDownReal);
export const ChevronLeft: LucideIcon = decorar(ChevronLeftReal);
export const ChevronRight: LucideIcon = decorar(ChevronRightReal);
export const ChevronUp: LucideIcon = decorar(ChevronUpReal);
export const Circle: LucideIcon = decorar(CircleReal);
export const ClipboardCheck: LucideIcon = decorar(ClipboardCheckReal);
export const Clock: LucideIcon = decorar(ClockReal);
export const Coins: LucideIcon = decorar(CoinsReal);
export const Command: LucideIcon = decorar(CommandReal);
export const Compass: LucideIcon = decorar(CompassReal);
export const Contact: LucideIcon = decorar(ContactReal);
export const Copy: LucideIcon = decorar(CopyReal);
export const Crosshair: LucideIcon = decorar(CrosshairReal);
export const Crown: LucideIcon = decorar(CrownReal);
export const Database: LucideIcon = decorar(DatabaseReal);
export const DollarSign: LucideIcon = decorar(DollarSignReal);
export const Download: LucideIcon = decorar(DownloadReal);
export const Edit: LucideIcon = decorar(EditReal);
export const Edit2: LucideIcon = decorar(Edit2Real);
export const ExternalLink: LucideIcon = decorar(ExternalLinkReal);
export const Eye: LucideIcon = decorar(EyeReal);
export const EyeOff: LucideIcon = decorar(EyeOffReal);
export const FileBarChart: LucideIcon = decorar(FileBarChartReal);
export const FileDown: LucideIcon = decorar(FileDownReal);
export const FileJson: LucideIcon = decorar(FileJsonReal);
export const FileSpreadsheet: LucideIcon = decorar(FileSpreadsheetReal);
export const FileText: LucideIcon = decorar(FileTextReal);
export const FileWarning: LucideIcon = decorar(FileWarningReal);
export const Filter: LucideIcon = decorar(FilterReal);
export const Fingerprint: LucideIcon = decorar(FingerprintReal);
export const Flame: LucideIcon = decorar(FlameReal);
export const Gauge: LucideIcon = decorar(GaugeReal);
export const Globe: LucideIcon = decorar(GlobeReal);
export const GripVertical: LucideIcon = decorar(GripVerticalReal);
export const Hand: LucideIcon = decorar(HandReal);
export const HardDrive: LucideIcon = decorar(HardDriveReal);
export const Hash: LucideIcon = decorar(HashReal);
export const HelpCircle: LucideIcon = decorar(HelpCircleReal);
export const History: LucideIcon = decorar(HistoryReal);
export const Home: LucideIcon = decorar(HomeReal);
export const Hourglass: LucideIcon = decorar(HourglassReal);
export const Image: LucideIcon = decorar(ImageReal);
export const Info: LucideIcon = decorar(InfoReal);
export const Key: LucideIcon = decorar(KeyReal);
export const KeyRound: LucideIcon = decorar(KeyRoundReal);
export const Keyboard: LucideIcon = decorar(KeyboardReal);
export const Languages: LucideIcon = decorar(LanguagesReal);
export const Laptop: LucideIcon = decorar(LaptopReal);
export const Layers: LucideIcon = decorar(LayersReal);
export const LayoutDashboard: LucideIcon = decorar(LayoutDashboardReal);
export const LayoutGrid: LucideIcon = decorar(LayoutGridReal);
export const Lightbulb: LucideIcon = decorar(LightbulbReal);
export const Link2: LucideIcon = decorar(Link2Real);
export const List: LucideIcon = decorar(ListReal);
export const ListFilter: LucideIcon = decorar(ListFilterReal);
export const Loader2: LucideIcon = decorar(Loader2Real);
export const Lock: LucideIcon = decorar(LockReal);
export const LogOut: LucideIcon = decorar(LogOutReal);
export const Mail: LucideIcon = decorar(MailReal);
export const Map: LucideIcon = decorar(MapReal);
export const MapPin: LucideIcon = decorar(MapPinReal);
export const MapPinOff: LucideIcon = decorar(MapPinOffReal);
export const Maximize2: LucideIcon = decorar(Maximize2Real);
export const Medal: LucideIcon = decorar(MedalReal);
export const Menu: LucideIcon = decorar(MenuReal);
export const MessageCircle: LucideIcon = decorar(MessageCircleReal);
export const MessageSquare: LucideIcon = decorar(MessageSquareReal);
export const MessagesSquare: LucideIcon = decorar(MessagesSquareReal);
export const Minimize2: LucideIcon = decorar(Minimize2Real);
export const Minus: LucideIcon = decorar(MinusReal);
export const Monitor: LucideIcon = decorar(MonitorReal);
export const Moon: LucideIcon = decorar(MoonReal);
export const MoreHorizontal: LucideIcon = decorar(MoreHorizontalReal);
export const MoreVertical: LucideIcon = decorar(MoreVerticalReal);
export const MousePointerClick: LucideIcon = decorar(MousePointerClickReal);
export const Music: LucideIcon = decorar(MusicReal);
export const Navigation: LucideIcon = decorar(NavigationReal);
export const Network: LucideIcon = decorar(NetworkReal);
export const Package: LucideIcon = decorar(PackageReal);
export const PackageCheck: LucideIcon = decorar(PackageCheckReal);
export const PackageSearch: LucideIcon = decorar(PackageSearchReal);
export const Palette: LucideIcon = decorar(PaletteReal);
export const Pause: LucideIcon = decorar(PauseReal);
export const Pencil: LucideIcon = decorar(PencilReal);
export const PencilLine: LucideIcon = decorar(PencilLineReal);
export const Phone: LucideIcon = decorar(PhoneReal);
export const PhoneCall: LucideIcon = decorar(PhoneCallReal);
export const PhoneOff: LucideIcon = decorar(PhoneOffReal);
export const Play: LucideIcon = decorar(PlayReal);
export const PlugZap: LucideIcon = decorar(PlugZapReal);
export const Plus: LucideIcon = decorar(PlusReal);
export const Power: LucideIcon = decorar(PowerReal);
export const PowerOff: LucideIcon = decorar(PowerOffReal);
export const Printer: LucideIcon = decorar(PrinterReal);
export const Radar: LucideIcon = decorar(RadarReal);
export const Radio: LucideIcon = decorar(RadioReal);
export const Receipt: LucideIcon = decorar(ReceiptReal);
export const RefreshCw: LucideIcon = decorar(RefreshCwReal);
export const Repeat: LucideIcon = decorar(RepeatReal);
export const RotateCcw: LucideIcon = decorar(RotateCcwReal);
export const Route: LucideIcon = decorar(RouteReal);
export const Ruler: LucideIcon = decorar(RulerReal);
export const Satellite: LucideIcon = decorar(SatelliteReal);
export const Save: LucideIcon = decorar(SaveReal);
export const Scale: LucideIcon = decorar(ScaleReal);
export const Search: LucideIcon = decorar(SearchReal);
export const Send: LucideIcon = decorar(SendReal);
export const SendHorizonal: LucideIcon = decorar(SendHorizonalReal);
export const Server: LucideIcon = decorar(ServerReal);
export const Settings: LucideIcon = decorar(SettingsReal);
export const Settings2: LucideIcon = decorar(Settings2Real);
export const Share2: LucideIcon = decorar(Share2Real);
export const Sheet: LucideIcon = decorar(SheetReal);
export const Shield: LucideIcon = decorar(ShieldReal);
export const ShieldAlert: LucideIcon = decorar(ShieldAlertReal);
export const ShieldCheck: LucideIcon = decorar(ShieldCheckReal);
export const ShieldOff: LucideIcon = decorar(ShieldOffReal);
export const ShieldQuestion: LucideIcon = decorar(ShieldQuestionReal);
export const ShieldX: LucideIcon = decorar(ShieldXReal);
export const ShoppingBag: LucideIcon = decorar(ShoppingBagReal);
export const Smartphone: LucideIcon = decorar(SmartphoneReal);
export const Sparkles: LucideIcon = decorar(SparklesReal);
export const Square: LucideIcon = decorar(SquareReal);
export const Star: LucideIcon = decorar(StarReal);
export const Sun: LucideIcon = decorar(SunReal);
export const Target: LucideIcon = decorar(TargetReal);
export const Terminal: LucideIcon = decorar(TerminalReal);
export const Ticket: LucideIcon = decorar(TicketReal);
export const Timer: LucideIcon = decorar(TimerReal);
export const TrafficCone: LucideIcon = decorar(TrafficConeReal);
export const Trash2: LucideIcon = decorar(Trash2Real);
export const TrendingDown: LucideIcon = decorar(TrendingDownReal);
export const TrendingUp: LucideIcon = decorar(TrendingUpReal);
export const Trophy: LucideIcon = decorar(TrophyReal);
export const Truck: LucideIcon = decorar(TruckReal);
export const Undo2: LucideIcon = decorar(Undo2Real);
export const Unlink: LucideIcon = decorar(UnlinkReal);
export const Upload: LucideIcon = decorar(UploadReal);
export const User: LucideIcon = decorar(UserReal);
export const UserCog: LucideIcon = decorar(UserCogReal);
export const UserMinus: LucideIcon = decorar(UserMinusReal);
export const UserPlus: LucideIcon = decorar(UserPlusReal);
export const UserRound: LucideIcon = decorar(UserRoundReal);
export const UserX: LucideIcon = decorar(UserXReal);
export const Users: LucideIcon = decorar(UsersReal);
export const Volume2: LucideIcon = decorar(Volume2Real);
export const VolumeX: LucideIcon = decorar(VolumeXReal);
export const Wallet: LucideIcon = decorar(WalletReal);
export const Warehouse: LucideIcon = decorar(WarehouseReal);
export const Waypoints: LucideIcon = decorar(WaypointsReal);
export const Webhook: LucideIcon = decorar(WebhookReal);
export const Weight: LucideIcon = decorar(WeightReal);
export const Wifi: LucideIcon = decorar(WifiReal);
export const WifiOff: LucideIcon = decorar(WifiOffReal);
export const X: LucideIcon = decorar(XReal);
export const XCircle: LucideIcon = decorar(XCircleReal);
export const Zap: LucideIcon = decorar(ZapReal);
