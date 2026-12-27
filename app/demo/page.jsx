import fs from 'node:fs';
import path from 'node:path';
import Dashboard from '@/components/Dashboard';
import { SiteHeader, SiteFooter, StravaButton } from '@/components/SiteChrome';

export const metadata = {
  title: 'Demo',
  description: 'Explore the Stride Atlas dashboard with sample data.',
};

function loadDemoData() {
  const p = path.join(process.cwd(), 'data', 'runs.json');
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export default function DemoPage() {
  const data = loadDemoData();

  if (!data || !data.runs?.length) {
    return (
      <>
        <div className="page-head"><SiteHeader /></div>
        <main className="page-body notice">
          <h1>Demo data not available.</h1>
          <p>Connect your Strava account to see the full experience.</p>
          <StravaButton />
        </main>
        <SiteFooter />
      </>
    );
  }

  return <Dashboard data={data} mode="demo" />;
}
