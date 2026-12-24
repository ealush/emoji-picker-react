import { useEffect, useState } from 'react';

import {
  DEFAULT_STATS,
  fetchGitHubStars,
  fetchNpmData,
  type StatsData,
} from '@/lib/stats';

export function Stats({
  className,
  initialStats,
}: {
  className?: string;
  initialStats?: StatsData;
}) {
  const [stats, setStats] = useState<StatsData>(initialStats ?? DEFAULT_STATS);

  useEffect(() => {
    Promise.all([fetchNpmData(), fetchGitHubStars()]).then(([npmData, stars]) =>
      setStats({
        downloads: npmData.downloads,
        stars,
        version: npmData.version,
      }),
    );
  }, []);

  return (
    <p className={className}>
      <strong>{stats.downloads}</strong> downloads a month,{' '}
      <strong>{stats.stars}</strong> stars on GitHub
    </p>
  );
}
