// Small stroke icons (24px grid, currentColor) so nothing depends on an icon font.
const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
type I = { size?: number; className?: string };
const svg = (d: React.ReactNode) => function Icon({ size = 20, className }: I) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className} {...P}>{d}</svg>;
};
export const IHome = svg(<><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></>);
export const ICal = svg(<><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>);
export const IFolder = svg(<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />);
export const IChat = svg(<path d="M4 6.5a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z" />);
export const IChart = svg(<><path d="M5 20V11M12 20V5M19 20v-6" /></>);
export const IGear = svg(<><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></>);
export const IPlay = svg(<><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5 3.5-5 3.5z" /></>);
export const IStack = svg(<><rect x="6" y="3.5" width="13" height="13" rx="2" /><path d="M4 7v11a2 2 0 0 0 2 2h11" /></>);
export const IImages = svg(<><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M20.5 16l-5-5-8.5 8.5" /></>);
export const ICheck = svg(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const IArrow = svg(<path d="M5 12h14M13 6l6 6-6 6" />);
export const IUp = svg(<path d="M12 19V5M6 11l6-6 6 6" />);
export const IDown = svg(<path d="M12 5v14M6 13l6 6 6-6" />);
export const ICopy = svg(<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>);
export const IDownload = svg(<><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></>);
export const IMusic = svg(<><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>);
export const ISpark = svg(<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />);
export const IPlus = svg(<path d="M12 5v14M5 12h14" />);
export const ILive = svg(<><circle cx="12" cy="12" r="2.5" /><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" /></>);
export const IEdit = svg(<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />);
export const IOut = svg(<><path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" /><path d="M10 16l-4-4 4-4M6 12h10" /></>);
export const IExternal = svg(<><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>);
export const IRefresh = svg(<><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" /></>);
