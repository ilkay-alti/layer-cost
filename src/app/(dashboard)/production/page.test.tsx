import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import ProductionPipelinePage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/production',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('ProductionPipelinePage (Kanban Üretim Hattı, MRP ve Bakım Saati)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('Kanban sütunlarını, MRP ve yazıcı bakım şeridini yükler; aktif baskıyı tamamlayarak stoğa geçirir', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <ProductionPipelinePage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText(/Üretim Hattı \(Kanban\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Pre-Flight MRP/i)).toBeInTheDocument();
    expect(screen.getByText(/Yazıcı Çalışma Saati & Bakım Durumu/i)).toBeInTheDocument();

    // Demo seed'deki aktif baskıyı Tamamla butonuyla tamamla -> sayısı 1 azalmalı ve bildirim çıkmalı
    const completeBtns = await screen.findAllByRole('button', { name: /^Tamamla$/i });
    const beforeCount = completeBtns.length;
    await user.click(completeBtns[0]!);

    await waitFor(() => {
      expect(screen.getByText(/Üretim tamamlandı ve mamul stoğa eklendi/i)).toBeInTheDocument();
    });
    expect(screen.queryAllByRole('button', { name: /^Tamamla$/i }).length).toBe(
      beforeCount - 1,
    );
  });
});
