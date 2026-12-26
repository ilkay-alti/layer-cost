import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider, useToast } from './toast-provider';

function ToastTrigger() {
  const { toast } = useToast();
  return (
    <div>
      <button
        type="button"
        onClick={() => toast({ title: 'Başarılı işlem', description: 'Stok güncellendi' })}
      >
        Success Toast
      </button>
      <button type="button" onClick={() => toast({ title: 'Hata oluştu', tone: 'error' })}>
        Error Toast
      </button>
    </div>
  );
}

describe('ToastProvider (Bildirim Kuyruğu ve Otomatik Kapanma)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('bildirimleri gösterir, kapatma butonuyla ve süre dolunca otomatik kaldırır', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByText('Success Toast'));
    expect(screen.getByText('Başarılı işlem')).toBeInTheDocument();
    expect(screen.getByText('Stok güncellendi')).toBeInTheDocument();

    // Manuel kapatma
    fireEvent.click(screen.getByRole('button', { name: /Bildirimi kapat/i }));
    expect(screen.queryByText('Başarılı işlem')).toBeNull();

    // Otomatik kapanma (3600ms)
    fireEvent.click(screen.getByText('Error Toast'));
    expect(screen.getByText('Hata oluştu')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(3700);
    });
    expect(screen.queryByText('Hata oluştu')).toBeNull();
  });
});
