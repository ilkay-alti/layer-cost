'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createApiRepository } from '@/lib/repository/api-repo';
import { createCachedRepository } from '@/lib/repository/cached-repo';
import type { WorkspaceRepository } from '@/lib/repository/types';

const PUBLIC_PATHS = new Set([
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
]);

interface WorkspaceContextValue {
  isReady: boolean;
  repo: WorkspaceRepository;
  lowStockCount: number;
  refreshTrigger: number;
  notifyChanged: () => void;
  setLowStockCount: (count: number) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  repository,
  children,
}: {
  repository?: WorkspaceRepository;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [lowStockCount, setLowStockCount] = useState(0);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const defaultRepo = useMemo<WorkspaceRepository>(
    () => createCachedRepository(createApiRepository()),
    [],
  );
  const repo = repository ?? defaultRepo;

  const notifyChanged = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1);
  }, []);

  const isPublicPath = PUBLIC_PATHS.has(pathname);

  useEffect(() => {
    if (!repository && isPublicPath) {
      return;
    }

    let active = true;
    repo
      .listSpools()
      .then((spools) => {
        if (!active) return;
        setLowStockCount(
          spools.filter((s) => s.status === 'LOW' || s.status === 'EMPTY').length,
        );
      })
      .catch(() => {
        // Oturumsuz sayfalarda sessizce yoksay
      });
    return () => {
      active = false;
    };
  }, [repository, isPublicPath, repo, refreshTrigger]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      isReady: true,
      repo,
      lowStockCount,
      refreshTrigger,
      notifyChanged,
      setLowStockCount,
    }),
    [repo, lowStockCount, refreshTrigger, notifyChanged],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace yalnızca WorkspaceProvider içinde kullanılabilir.');
  }
  return ctx;
}
