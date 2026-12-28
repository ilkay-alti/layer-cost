import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import LandingPage from './page';

describe('LandingPage (Vitrin)', () => {
  it('3 modülü (Üretim · Depo · Dağıtım) ve gerçek Kayıt / Giriş bağlantılarını gösterir, Demo içermez', () => {
    render(<LandingPage />);

    expect(screen.getByText('1. Üretim')).toBeInTheDocument();
    expect(screen.getByText('2. Depo')).toBeInTheDocument();
    expect(screen.getByText('3. Dağıtım')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ücretsiz Hesap Oluştur/i })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(screen.getAllByRole('link', { name: /Giriş Yap/i })[0]).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.queryByText(/Demo Modu/i)).not.toBeInTheDocument();
  });
});
