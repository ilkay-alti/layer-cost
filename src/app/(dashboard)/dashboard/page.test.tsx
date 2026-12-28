import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import DashboardPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('DashboardPage (Kontrol Paneli — 3 Modüllü Özet)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('Üretim · Depo · Dağıtım şeridini, KPI kartlarını, kritik stokları ve Sanal AMS özetini gösterir', async () => {
    render(
      <WorkspaceProvider repository={createInMemoryRepository()}>
        <DashboardPage />
      </WorkspaceProvider>,
    );

    expect(await screen.findByText('Kontrol Paneli')).toBeInTheDocument();
    expect(screen.getByText('1. Üretim')).toBeInTheDocument();
    expect(screen.getByText('2. Depo')).toBeInTheDocument();
    expect(screen.getByText('3. Dağıtım')).toBeInTheDocument();
    expect(screen.getByText('Kritik Stok Uyarıları')).toBeInTheDocument();
    expect(screen.getByText('Sanal AMS Özeti')).toBeInTheDocument();
    expect(screen.getByText('Bambu Lab X1 Carbon')).toBeInTheDocument();
  });
});
