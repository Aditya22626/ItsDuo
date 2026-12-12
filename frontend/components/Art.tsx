import type { ReactNode } from 'react';
export function Owl({ className = '' }: {
    className?: string;
}) { return <img className={`owl ${className}`} src="/owl.svg" alt="ItsDuo owl"/>; }
export function Icon({ name, size = 30 }: {
    name: string;
    size?: number;
}) {
    const art: Record<string, ReactNode> = {
        learn: <><path d="M3 14 16 3l13 11v15H3Z" fill="#ffb44b"/><path d="m1 15 15-13 15 13-4 3L16 8 5 18Z" fill="#ff6d43"/><path d="M12 19h8v10h-8Z" fill="#fff3ce"/></>,
        practice: <><path d="M5 17v-4a11 11 0 0 1 22 0v4" fill="none" stroke="#9c6bea" strokeWidth="5"/><rect x="2" y="14" width="8" height="13" rx="4" fill="#ce82ff"/><rect x="22" y="14" width="8" height="13" rx="4" fill="#ce82ff"/></>,
        league: <><path d="M3 4h26v15q0 8-13 12Q3 27 3 19Z" fill="#e7a654"/><path d="M7 7h18v11q0 6-9 10-9-4-9-10Z" fill="#ffce76"/><path d="m16 10 2 5 6 1-4 4 1 5-5-3-5 3 1-5-4-4 6-1Z" fill="#fff3c5"/></>,
        quests: <><rect x="4" y="7" width="24" height="23" rx="5" fill="#ffbc00"/><rect x="2" y="5" width="28" height="10" rx="4" fill="#ffdd55"/><path d="M13 12h6v8h-6Z" fill="#a9671e"/></>,
        shop: <><path d="M3 12h26v17H3Z" fill="#dc8cff"/><path d="M1 13 5 4h22l4 9Z" fill="#f49bc6"/><path d="M7 4h4l-2 9H3m11-9h4v9h-5m9-9h4l4 9h-6" fill="#fff"/><rect x="12" y="19" width="8" height="10" rx="2" fill="#fff"/></>,
        profile: <><circle cx="16" cy="10" r="8" fill="#a3a9ff"/><path d="M2 30v-4a14 12 0 0 1 28 0v4Z" fill="#858de8"/></>,
        more: <>{[6, 16, 26].map(x => <circle key={x} cx={x} cy="16" r="3.5" fill="#a5a5a5"/>)}</>,
        fire: <><path d="M17 1q6 9 3 14 5-2 6-6 8 13-1 20-9 7-18-1Q-1 20 8 10q0 6 4 6Q10 7 17 1Z" fill="#ff9600"/><path d="M16 15q9 8 4 13-5 5-10-1-3-4 6-12Z" fill="#ffcb45"/></>,
        gem: <><path d="m3 9 6-7h14l6 7-13 22Z" fill="#1cb0f6"/><path d="m3 9 13 22-5-22 5-7H9Z" fill="#73d7ff"/><path d="m16 2 5 7-5 22L29 9l-6-7Z" fill="#008bd2"/></>,
        heart: <><path d="M16 30 3 17C-6 6 8-3 16 7 24-3 38 6 29 17Z" fill="#ff4b4b"/><path d="M5 9q1-4 6-3" stroke="#ff9c9c" strokeWidth="3" fill="none" strokeLinecap="round"/></>,
        xp: <><path d="m17 1-14 18h10l-1 12 17-20H18Z" fill="#ffc800"/><path d="m17 1-4 14H7Z" fill="#ffe26d"/></>,
        star: <path d="m16 1 5 9 10 2-7 8 1 10-9-5-9 5 1-10-7-8 10-2Z" fill="currentColor"/>,
        check: <path d="m5 16 7 7L27 7" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none"/>,
        lock: <><rect x="6" y="14" width="20" height="15" rx="4" fill="currentColor"/><path d="M10 15V9a6 6 0 0 1 12 0v6" stroke="currentColor" strokeWidth="4" fill="none"/></>,
        book: <><path d="M2 5q7-2 14 3 7-5 14-3v23q-7-2-14 2-7-4-14-2Z" stroke="currentColor" strokeWidth="2.5" fill="none"/><path d="M16 8v21M6 12l6 2m8 0 6-2M6 18l6 2m8 0 6-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></>,
        flag: <><rect x="1" y="5" width="30" height="22" rx="4" fill="#262626"/><path d="M1 12h30v8H1Z" fill="#df2929"/><path d="M1 20h30v3q0 4-4 4H5q-4 0-4-4Z" fill="#ffd146"/></>,
        trophy: <><path d="M9 3h14v13q0 8-7 8t-7-8Z" fill="#ffc800"/><path d="M9 7H3v5q0 8 8 8m12-13h6v5q0 8-8 8" fill="none" stroke="#ffb000" strokeWidth="3"/><path d="M16 22v6m-8 2h16" stroke="#e3a600" strokeWidth="4" strokeLinecap="round"/></>
    };
    return <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="icon">{art[name] || art.star}</svg>;
}
