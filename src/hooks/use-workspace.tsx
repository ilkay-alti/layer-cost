'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createApiRepository } from '@/lib/repository/api-repo';
import {
  createCachedRepository,
  type CachedWorkspaceRepository,
} from '@/lib/repository/cached-repo';
import { createDemoRepository, type DemoWorkspaceRepository } from '@/lib/repository/demo-repo';
import type { WorkspaceRepository } from '@/lib/repository/types';

export const DEMO_COOKIE_NAME = 'layercost_demo';

const PUBLIC_PATHS = new Set(['/', '/login', '/register']);

function readDemoCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie
    .split(';')
    .map((c) => c.trim())
    .some((c) => c === `${DEMO_COOKIE_NAME}=1`);
}

export function enableDemoModeCookie(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_COOKIE_NAME}=1; path=/; max-age=2592000; SameSite=Lax`;
}

export function disableDemoModeCookie(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

interface WorkspaceContextValue {
  isDemo: boolean;
  isReady: boolean;
  repo: WorkspaceRepository;
  lowStockCount: number;
  refreshTrigger: number;
  notifyChanged: () => void;
  setLowStockCount: (count: number) => void;
  resetDemoData: () => void;
  exportDemoJson: () => string;
  importDemoJson: (rawJson: string) => void;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  initialIsDemo,
  children,
}: {
  initialIsDemo: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isDemo, setIsDemo] = useState(initialIsDemo);
  const [isReady, setIsReady] = useState(initialIsDemo);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    setIsDemo(initialIsDemo || readDemoCookie());
    setIsReady(true);
  }, [initialIsDemo]);

  const rawDemoRepo = useMemo<DemoWorkspaceRepository>(() => createDemoRepository(), []);
  const cachedDemoRepo = useMemo<CachedWorkspaceRepository>(
    () => createCachedRepository(rawDemoRepo),
    [rawDemoRepo],
  );
  const cachedApiRepo = useMemo<CachedWorkspaceRepository>(
    () => createCachedRepository(createApiRepository()),
    [],
  );
  const repo: WorkspaceRepository = isDemo ? cachedDemoRepo : cachedApiRepo;

  const notifyChanged = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1);
  }, []);

  const resetDemoData = useCallback(() => {
    rawDemoRepo.resetDemo();
    cachedDemoRepo.invalidateAll();
    notifyChanged();
  }, [rawDemoRepo, cachedDemoRepo, notifyChanged]);

  const exportDemoJson = useCallback(() => rawDemoRepo.exportDemoJson(), [rawDemoRepo]);

  const importDemoJson = useCallback(
    (rawJson: string) => {
      rawDemoRepo.importDemoJson(rawJson);
      cachedDemoRepo.invalidateAll();
      notifyChanged();
    },
    [rawDemoRepo, cachedDemoRepo, notifyChanged],
  );

  const enterDemoMode = useCallback(() => {
    enableDemoModeCookie();
    cachedDemoRepo.invalidateAll();
    setIsDemo(true);
    setIsReady(true);
    notifyChanged();
  }, [cachedDemoRepo, notifyChanged]);

  const exitDemoMode = useCallback(() => {
    disableDemoModeCookie();
    cachedApiRepo.invalidateAll();
    setIsDemo(false);
    notifyChanged();
  }, [cachedApiRepo, notifyChanged]);

  const isPublicPath = PUBLIC_PATHS.has(pathname);

  useEffect(() => {
    if (!isReady) return;
    if (!isDemo && isPublicPath) {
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
  }, [isReady, isDemo, isPublicPath, repo, refreshTrigger]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      isDemo,
      isReady,
      repo,
      lowStockCount,
      refreshTrigger,
      notifyChanged,
      setLowStockCount,
      resetDemoData,
      exportDemoJson,
      importDemoJson,
      enterDemoMode,
      exitDemoMode,
    }),
    [
      isDemo,
      isReady,
      repo,
      lowStockCount,
      refreshTrigger,
      notifyChanged,
      resetDemoData,
      exportDemoJson,
      importDemoJson,
      enterDemoMode,
      exitDemoMode,
    ],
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
