import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QrScannerModal } from './qr-scanner-modal';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe('QrScannerModal (Manuel/USB QR ve Yerel BarcodeDetector Kamera Taraması)', () => {
  afterEach(() => {
    pushMock.mockReset();
    vi.restoreAllMocks();
    delete (window as Window & { BarcodeDetector?: unknown }).BarcodeDetector;
  });

  it('BarcodeDetector yoksa uyarı gösterir, geçersiz kodu reddeder ve geçerli kodu ilgili QR rotasına yönlendirir', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<QrScannerModal open={true} onClose={onClose} />);

    expect(
      screen.getByText(/yerel BarcodeDetector kamera taramasını desteklemiyor/i),
    ).toBeInTheDocument();

    const input = screen.getByLabelText(/QR Kodu veya URL ile Hızlı Git/i);
    await user.type(input, 'gecersiz-kod{Enter}');
    expect(screen.getByText(/Geçerli bir LayerCost QR kodu bulunamadı/i)).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, 'LC-PART-ORG-01{Enter}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith('/p/LC-PART-ORG-01');
  });

  it('yerel BarcodeDetector ve kamera akışı varsa QR yakalayınca kamerayı durdurup yönlendirir', async () => {
    const onClose = vi.fn();
    const stopTrack = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    // HTMLVideoElement.play ve readyState jsdom stub
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    Object.defineProperty(HTMLMediaElement.prototype, 'readyState', {
      configurable: true,
      get: () => 4,
    });

    let rafCalled = false;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      if (!rafCalled) {
        rafCalled = true;
        setTimeout(() => cb(500), 0);
      }
      return 1;
    });

    class MockBarcodeDetector {
      async detect() {
        return [{ rawValue: 'https://layercost.app/s/LC-PLA-KOMUR-01' }];
      }
    }
    (window as Window & { BarcodeDetector?: unknown }).BarcodeDetector = MockBarcodeDetector;

    render(<QrScannerModal open={true} onClose={onClose} />);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/s/LC-PLA-KOMUR-01');
    });
    expect(stopTrack).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
