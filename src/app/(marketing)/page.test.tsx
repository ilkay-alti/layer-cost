import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import LandingPage from './page';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: pushMock }),
}));

describe('LandingPage (Vitrin ve Tek Tıkla Demo Akışı)', () => {
  beforeEach(() => {
    pushMock.mockReset();
    document.cookie = 'layercost_demo=; path=/; max-age=0';
  });

  it('3 modülü (Üretim · Depo · Dağıtım) gösterir ve Demo butonlarıyla hedef sayfalara yönlendirir', async () => {
    const user = userEvent.setup();
    render(
      <WorkspaceProvider initialIsDemo={false}>
        <LandingPage />
      </WorkspaceProvider>,
    );

    expect(screen.getByText('1. Üretim')).toBeInTheDocument();
    expect(screen.getByText('2. Depo')).toBeInTheDocument();
    expect(screen.getByText('3. Dağıtım')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tek Tıkla Demo Modunu Başlat/i }));
    expect(document.cookie).toContain('layercost_demo=1');
    expect(pushMock).toHaveBeenCalledWith('/dashboard');

    await user.click(screen.getByRole('button', { name: /\.3mf Hesaplayıcıyı Dene/i }));
    expect(pushMock).toHaveBeenCalledWith('/calculator');
  });
});
