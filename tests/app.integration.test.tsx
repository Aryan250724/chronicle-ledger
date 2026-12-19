import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('ChronicleLedger UI integration & accessibility', () => {
  it('renders full-year fixture, opens citation drawer, runs Q&A, challenges insight, and loads sparse fixture', async () => {
    render(<App />);

    // Default fixture loaded with strong evidence
    expect(await screen.findByText(/Strong Evidence Coverage/i)).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('tablist')).toBeInTheDocument();

    // Open a citation chip -> SourceDrawer opens as dialog with Escape support
    const chips = screen.getAllByTitle(/Inspect /i);
    expect(chips.length).toBeGreaterThan(0);
    fireEvent.click(chips[0]!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Challenge an insight and verify downstream update badge
    const challengeButtons = screen.getAllByRole('button', { name: /Challenge or reshape conclusion/i });
    fireEvent.click(challengeButtons[0]!);
    const noteInput = await screen.findByLabelText(/Your updated interpretation/i);
    fireEvent.change(noteInput, { target: { value: 'Adjusted via integration test.' } });
    fireEvent.click(screen.getByRole('button', { name: /Apply & Recompute/i }));
    expect(await screen.findByText(/Reshaped by You/i)).toBeInTheDocument();

    // Switch to Q&A tab and ask drain-month question
    fireEvent.click(screen.getByRole('tab', { name: /Q&A/i }));
    fireEvent.click(screen.getByRole('button', { name: /Which months drained me most, and why\?/i }));
    expect(await screen.findByText(/Your most draining months were/i)).toBeInTheDocument();

    // Switch to Shareable Story tab and confirm RedactionGate badge + no private leak
    fireEvent.click(screen.getByRole('tab', { name: /Shareable Story/i }));
    expect(await screen.findByText(/RedactionGate Verified/i)).toBeInTheDocument();
    expect(screen.queryByText(/Riverside Cardiology/i)).not.toBeInTheDocument();

    // Switch to Sources & Fixtures tab and load Sparse fixture -> Thin Evidence banner
    fireEvent.click(screen.getByRole('tab', { name: /Sources & Fixtures/i }));
    fireEvent.click(screen.getByRole('button', { name: /Load Sparse \/ Thin Evidence/i }));
    expect(await screen.findByText(/Thin Evidence Mode Active/i)).toBeInTheDocument();
  });
});
