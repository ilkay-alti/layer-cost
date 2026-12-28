import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resolveQrTarget } from '@/lib/qr/resolve-qr';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import { CommandPalette } from './command-palette';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/dashboard',
}));

function PaletteHarness() {
  const [open, setOpen] = useState(false);
  return (
    <WorkspaceProvider repository={createInMemoryRepository()}>
      <CommandPalette open={open} onOpenChange={setOpen} />
    </WorkspaceProvider>
  );
}

describe('QR Çözümleyici ve Ctrl+K Komut Paleti', () => {
  beforeEach(() => {
    window.localStorage.clear();
    pushMock.mockReset();
  });

  it('resolveQrTarget ham QR kodlarını ve tam URL’leri doğru parça/makara rotalarına çözümler', () => {
    expect(resolveQrTarget('LC-PART-ORG-01')).toEqual({
      kind: 'part',
      token: 'LC-PART-ORG-01',
      href: '/p/LC-PART-ORG-01',
    });
    expect(resolveQrTarget('https://layercost.app/p/LC-PART-ORG-01?ref=qr')).toEqual({
      kind: 'part',
      token: 'LC-PART-ORG-01',
      href: '/p/LC-PART-ORG-01',
    });
    expect(resolveQrTarget('LC-PLA-KOMUR-01')).toEqual({
      kind: 'spool',
      token: 'LC-PLA-KOMUR-01',
      href: '/s/LC-PLA-KOMUR-01',
    });
    expect(resolveQrTarget('/s/LC-PETG-GRI-02')).toEqual({
      kind: 'spool',
      token: 'LC-PETG-GRI-02',
      href: '/s/LC-PETG-GRI-02',
    });
    expect(resolveQrTarget('rastgele metin')).toBeNull();
  });

  it('Ctrl+K ile açılır, parça/bayi filtreler ve doğrudan QR koduyla hedef sayfaya yönlendirir', async () => {
    const user = userEvent.setup();
    render(<PaletteHarness />);

    expect(screen.queryByRole('dialog')).toBeNull();

    // Ctrl+K kısayolu ile aç
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const input = await screen.findByPlaceholderText(/Parça, makara, bayi/i);

    // Demo parça ismini ara (Çok Renkli Masa Organizeri -> /p/LC-PART-ORG-01)
    await user.type(input, 'Organizer');
    const orgBtn = await screen.findByText(/^Çok Renkli Masa Organizeri$/i);
    await user.click(orgBtn);
    expect(pushMock).toHaveBeenCalledWith('/p/LC-PART-ORG-01');

    // Tekrar Ctrl+K ile aç ve doğrudan makara QR kodu yapıştırıp Enter'a bas
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const input2 = await screen.findByPlaceholderText(/Parça, makara, bayi/i);
    await user.type(input2, 'LC-PLA-KOMUR-01{Enter}');
    expect(pushMock).toHaveBeenCalledWith('/s/LC-PLA-KOMUR-01');
  });
});
