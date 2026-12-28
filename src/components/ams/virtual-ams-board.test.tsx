import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { VirtualAmsBoard } from './virtual-ams-board';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import type { PrinterDTO, SpoolDTO } from '@/lib/repository/types';

function BoardHarness({
  initialPrinters,
  spools,
  onAssignSpy,
}: {
  initialPrinters: PrinterDTO[];
  spools: SpoolDTO[];
  onAssignSpy: (slotId: string, spoolId: string | null) => Promise<PrinterDTO[]>;
}) {
  const [printers, setPrinters] = useState(initialPrinters);
  return (
    <VirtualAmsBoard
      printers={printers}
      spools={spools}
      onAssign={async (slotId, spoolId) => {
        const next = await onAssignSpy(slotId, spoolId);
        setPrinters(next);
      }}
    />
  );
}

describe('VirtualAmsBoard bileşeni', () => {
  it('bir makarayı boş slota monte eder ve eski slottan otomatik taşır', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryRepository();
    const printers = await repo.listPrinters();
    const spools = await repo.listSpools();

    render(
      <BoardHarness
        initialPrinters={printers}
        spools={spools}
        onAssignSpy={(slotId, spoolId) => repo.assignAmsSlot(slotId, spoolId)}
      />,
    );

    // Başlangıçta PLA Matte Kömür AMS 1 Slot 1'de
    expect(screen.getByTestId('ams-slot-slot-x1c-1-1')).toHaveTextContent('PLA Matte Kömür');
    expect(screen.getByTestId('ams-slot-slot-x1c-2-3')).toHaveTextContent('Boş');

    // Boş AMS 2 Slot 3'e tıkla ve modal içinden PLA Matte Kömür'ü seç
    await user.click(screen.getByTestId('ams-slot-slot-x1c-2-3'));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /PLA Matte Kömür/i }));

    expect(await screen.findByTestId('ams-slot-slot-x1c-2-3')).toHaveTextContent(
      'PLA Matte Kömür',
    );
    expect(screen.getByTestId('ams-slot-slot-x1c-1-1')).toHaveTextContent('Boş');
  });
});
