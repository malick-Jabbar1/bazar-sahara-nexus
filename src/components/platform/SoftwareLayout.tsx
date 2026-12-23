import { Link, Outlet } from 'react-router-dom';
import { PioneerLogo } from '@/components/brand/PioneerLogo';
import { PLATFORM_SUPPORT } from '@/lib/platform';
export function SoftwareLayout() {
 return <div className="pbe-public min-h-screen"><header className="pbe-nav"><div className="pbe-container pbe-nav-inner flex-wrap"><Link to="/welcome" className="pbe-wordmark"><PioneerLogo size={42}/><span>PIONEER<span>BUSINESS EMPIRE</span></span></Link><nav aria-label="Software navigation" className="ml-auto flex flex-wrap items-center gap-4 py-3 text-sm font-semibold"><Link to="/software">Software Hub</Link><Link to="/software/purchases">My purchases</Link><Link to="/support">Support</Link><Link to="/welcome">Home</Link></nav></div></header><Outlet/><footer className="pbe-footer"><div className="pbe-container flex flex-wrap justify-between gap-4"><p>Pioneer Digital Solutions · BUILD. MANAGE. GROW.</p><Link to="/support">Payment & installation support</Link><a href={`mailto:${PLATFORM_SUPPORT.email}`}>{PLATFORM_SUPPORT.email}</a></div></footer></div>;
}
