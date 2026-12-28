import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { ToastProvider } from '@/components/ui/toast-provider';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import CatalogManagementPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/catalog',
}));

function renderCatalog() {
  const repo = createInMemoryRepository();
  const listProjectsSpy = vi.spyOn(repo, 'listProjects');
  const listGroupsSpy = vi.spyOn(repo, 'listProjectGroups');
  render(
    <ToastProvider>
      <WorkspaceProvider repository={repo}>
        <CatalogManagementPage />
      </WorkspaceProvider>
    </ToastProvider>,
  );
  return { repo, listProjectsSpy, listGroupsSpy };
}

describe('CatalogManagementPage', () => {
  it('grup, fiyat ve görünürlük güncellemelerinde sayfayı yeniden yüklemeden state günceller', async () => {
    const user = userEvent.setup();
    const { listProjectsSpy, listGroupsSpy } = renderCatalog();

    await screen.findByText('Müşteri Kataloğu & Koleksiyonlar');
    await screen.findAllByText('Masaüstü Düzen');
    expect(listProjectsSpy).toHaveBeenCalledTimes(1);
    expect(listGroupsSpy).toHaveBeenCalledTimes(1);

    // Yeni grup ekle
    await user.type(screen.getByLabelText('Grup adı'), 'Kahve Seti');
    await user.click(screen.getByRole('button', { name: /Grup Ekle/i }));
    await waitFor(() => expect(screen.getAllByText('Kahve Seti').length).toBeGreaterThan(0));

    // Ürün grubunu değiştir
    const groupSelect = screen.getByLabelText('Çok Renkli Masa Organizeri grubu');
    await user.selectOptions(groupSelect, 'Kahve Seti');
    await waitFor(() => expect(groupSelect).toHaveDisplayValue('Kahve Seti'));

    // Özel katalog fiyatı güncelle
    const priceInput = screen.getByLabelText('Çok Renkli Masa Organizeri özel katalog fiyatı');
    await user.clear(priceInput);
    await user.type(priceInput, '600');
    const savePriceButtons = screen.getAllByTitle('Fiyatı kaydet');
    await user.click(savePriceButtons[0]!);
    await waitFor(() => expect(priceInput).toHaveValue(600));

    // Ürün görünürlüğünü gizle
    const visibleButtons = screen.getAllByRole('button', { name: /Görünür/i });
    await user.click(visibleButtons[0]!);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Gizli/i })).toBeInTheDocument(),
    );

    // Hiçbir mutasyon sayfayı yeniden yüklememiş olmalı
    expect(listProjectsSpy).toHaveBeenCalledTimes(1);
    expect(listGroupsSpy).toHaveBeenCalledTimes(1);

    // Müşteri Sunum Modu
    await user.click(screen.getByRole('button', { name: /Müşteri Sunum Modu/i }));
    expect(screen.getByText(/Müşteri Sunum Modu:/i)).toBeInTheDocument();
    expect(screen.queryByText(/COGS, kâr, maliyet/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Yönetim Paneline Dön/i }));
    expect(screen.getByText('Müşteri Kataloğu & Koleksiyonlar')).toBeInTheDocument();
  });
});
