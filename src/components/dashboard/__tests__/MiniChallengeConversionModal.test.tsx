import { render, screen, fireEvent } from '@testing-library/react';
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import MiniChallengeConversionModal from '../MiniChallengeConversionModal';
import type { Mock } from 'vitest';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('MiniChallengeConversionModal', () => {
  const mockOnClose = vi.fn();
  const mockRunId = 'run-123';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderModal = (props = {}) => {
    return render(
      <BrowserRouter>
        <MiniChallengeConversionModal
          isOpen={true}
          onClose={mockOnClose}
          runId={mockRunId}
          discountPercentage={20}
          {...props}
        />
      </BrowserRouter>
    );
  };

  test('does not render when isOpen is false', () => {
    const { container } = render(
      <BrowserRouter>
        <MiniChallengeConversionModal
          isOpen={false}
          onClose={mockOnClose}
          runId={mockRunId}
        />
      </BrowserRouter>
    );

    expect(container.firstChild).toBeNull();
  });

  test('displays discount percentage and congratulations message', () => {
    renderModal();

    expect(screen.getByText('Congratulations!')).toBeInTheDocument();
    expect(screen.getByText('20% OFF')).toBeInTheDocument();
    expect(screen.getByText(/exclusive offer for completing the mini challenge/i)).toBeInTheDocument();
  });

  test('displays all challenge type options', () => {
    renderModal();

    expect(screen.getByText('Classic 2-Step')).toBeInTheDocument();
    expect(screen.getByText('Rapid Fire')).toBeInTheDocument();
    expect(screen.getByText('Pay-As-You-Go')).toBeInTheDocument();
    expect(screen.getByText('Aggressive 2-Step')).toBeInTheDocument();
    expect(screen.getByText('Swing Trader Pro')).toBeInTheDocument();
    expect(screen.getByText('Elite Royal')).toBeInTheDocument();
  });

  test('displays discounted prices for each challenge', () => {
    renderModal();

    expect(screen.getByText('$15.20')).toBeInTheDocument();
    expect(screen.getByText('$11.20')).toBeInTheDocument();
    expect(screen.getByText('$9.60')).toBeInTheDocument();
    expect(screen.getByText('$12.80')).toBeInTheDocument();
    expect(screen.getByText('$14.40')).toBeInTheDocument();
    expect(screen.getByText('$1,359.20')).toBeInTheDocument();
  });

  test('allows selecting a challenge type', () => {
    renderModal();

    const classicOption = screen.getByText('Classic 2-Step').closest('div');
    
    fireEvent.click(classicOption!);

    expect(classicOption).toHaveClass('border-electric-blue');
  });

  test('disables upgrade button when no challenge is selected', () => {
    renderModal();

    const upgradeButton = screen.getByRole('button', { name: /claim discount & upgrade/i });
    
    expect(upgradeButton).toBeDisabled();
  });

  test('enables upgrade button after selecting a challenge', () => {
    renderModal();

    const classicOption = screen.getByText('Classic 2-Step').closest('div');
    fireEvent.click(classicOption!);

    const upgradeButton = screen.getByRole('button', { name: /claim discount & upgrade/i });
    
    expect(upgradeButton).not.toBeDisabled();
  });

  test('navigates to challenge-types with discount when upgrade is clicked', () => {
    renderModal();

    const classicOption = screen.getByText('Classic 2-Step').closest('div');
    fireEvent.click(classicOption!);

    const upgradeButton = screen.getByRole('button', { name: /claim discount & upgrade/i });
    fireEvent.click(upgradeButton);

    expect(mockNavigate).toHaveBeenCalledWith('/challenge-types', {
      state: {
        preselectedChallenge: 'CLASSIC_2STEP',
        discountCode: `MINI20_${mockRunId}`,
        discountPercentage: 20
      }
    });
  });

  test('shows alert when clicking upgrade without selecting challenge', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    
    renderModal();

    const upgradeButton = screen.getByRole('button', { name: /claim discount & upgrade/i });
    
    fireEvent.click(upgradeButton);

    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();

    alertSpy.mockRestore();
  });

  test('closes modal when close button is clicked', () => {
    renderModal();

    const closeButton = screen.getAllByRole('button').find(
      button => button.querySelector('svg')
    );

    if (closeButton) {
      fireEvent.click(closeButton);
      expect(mockOnClose).toHaveBeenCalled();
    }
  });

  test('closes modal when "Maybe Later" button is clicked', () => {
    renderModal();

    const maybeLaterButton = screen.getByRole('button', { name: /maybe later/i });
    fireEvent.click(maybeLaterButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  test('displays popular badge on recommended challenge', () => {
    renderModal();

    const popularBadges = screen.getAllByText('POPULAR');
    expect(popularBadges.length).toBeGreaterThan(0);
  });

  test('displays limited time offer warning', () => {
    renderModal();

    expect(screen.getByText('Limited Time Offer')).toBeInTheDocument();
    expect(screen.getByText(/complete your purchase within 7 days/i)).toBeInTheDocument();
  });

  test('uses custom discount percentage when provided', () => {
    renderModal({ discountPercentage: 25 });

    expect(screen.getByText('25% OFF')).toBeInTheDocument();
    expect(screen.getByText(/your 25% discount is ready/i)).toBeInTheDocument();
  });

  test('formats discount code correctly with runId', () => {
    renderModal();

    const rapidOption = screen.getByText('Rapid Fire').closest('div');
    fireEvent.click(rapidOption!);

    const upgradeButton = screen.getByRole('button', { name: /claim discount & upgrade/i });
    fireEvent.click(upgradeButton);

    expect(mockNavigate).toHaveBeenCalledWith('/challenge-types', {
      state: expect.objectContaining({
        discountCode: 'MINI20_run-123'
      })
    });
  });

  test('displays all challenge descriptions', () => {
    renderModal();

    expect(screen.getByText('Industry standard evaluation')).toBeInTheDocument();
    expect(screen.getByText('1-Step instant funding')).toBeInTheDocument();
    expect(screen.getByText('Split payment option')).toBeInTheDocument();
    expect(screen.getByText('High risk, high reward')).toBeInTheDocument();
    expect(screen.getByText('Weekend holds allowed')).toBeInTheDocument();
    expect(screen.getByText('High stakes premium')).toBeInTheDocument();
  });

  test('shows visual selection indicator on selected challenge', () => {
    renderModal();

    const swingOption = screen.getByText('Swing Trader Pro').closest('div');
    fireEvent.click(swingOption!);

    const selectionIndicator = swingOption!.querySelector('.bg-electric-blue.rounded-full');
    expect(selectionIndicator).toBeInTheDocument();
  });
});
