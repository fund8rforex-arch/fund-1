import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import MiniChallengeWidget from '../MiniChallengeWidget';
import type { Mock } from 'vitest';

const mockGetMiniChallengeRun = vi.fn();

vi.mock('../../../services/apiService', () => ({
  apiService: {
    getMiniChallengeRun: mockGetMiniChallengeRun
  }
}));

describe('MiniChallengeWidget', () => {
  const mockUserId = 'user-123';
  const mockOnUpgradeClick = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('displays loading state initially', () => {
    mockGetMiniChallengeRun.mockReturnValue(
      new Promise(() => {})
    );

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);
    
    expect(screen.getByRole('status', { hidden: true })).toBeInTheDocument();
  });

  test('displays "No Active Mini Challenge" when no run exists', async () => {
    mockGetMiniChallengeRun.mockResolvedValue({
      success: true,
      data: null
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('No Active Mini Challenge')).toBeInTheDocument();
    });

    expect(screen.getByText('Start a free mini challenge and unlock exclusive rewards!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start free challenge/i })).toHaveAttribute('href', '/mini-challenge');
  });

  test('displays active run with correct data', async () => {
    const mockRun = {
      id: 'run-123',
      template_id: 'quick-start',
      template_name: 'Quick Start Challenge',
      status: 'active' as const,
      start_time: '2024-01-01T00:00:00Z',
      end_time: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      duration_hours: 24,
      starting_balance: 10000,
      current_balance: 10250,
      profit_target: 500,
      current_profit: 250,
      max_drawdown_pct: 5,
      daily_loss_limit_pct: 3,
      current_drawdown_pct: 1.2,
      rules_breached: []
    };

    mockGetMiniChallengeRun.mockResolvedValue({
      success: true,
      data: mockRun
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('Mini Challenge')).toBeInTheDocument();
    });

    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Quick Start Challenge')).toBeInTheDocument();
    expect(screen.getByText('$10,250')).toBeInTheDocument();
    expect(screen.getByText('+$250')).toBeInTheDocument();
    expect(screen.getByText(/time remaining/i)).toBeInTheDocument();
  });

  test('displays profit progress bar correctly', async () => {
    const mockRun = {
      id: 'run-123',
      template_id: 'quick-start',
      template_name: 'Quick Start Challenge',
      status: 'active' as const,
      start_time: '2024-01-01T00:00:00Z',
      end_time: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      duration_hours: 24,
      starting_balance: 10000,
      current_balance: 10250,
      profit_target: 500,
      current_profit: 250,
      max_drawdown_pct: 5,
      daily_loss_limit_pct: 3,
      current_drawdown_pct: 1.2,
      rules_breached: []
    };

    mockGetMiniChallengeRun.mockResolvedValue({
      success: true,
      data: mockRun
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('50.0%')).toBeInTheDocument();
    });
  });

  test('shows rule breach indicators when rules are breached', async () => {
    const mockRun = {
      id: 'run-123',
      template_id: 'quick-start',
      template_name: 'Quick Start Challenge',
      status: 'active' as const,
      start_time: '2024-01-01T00:00:00Z',
      end_time: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      duration_hours: 24,
      starting_balance: 10000,
      current_balance: 9500,
      profit_target: 500,
      current_profit: -500,
      max_drawdown_pct: 5,
      daily_loss_limit_pct: 3,
      current_drawdown_pct: 6.5,
      rules_breached: ['Max Drawdown Exceeded', 'Daily Loss Limit Breached']
    };

    mockGetMiniChallengeRun.mockResolvedValue({
      success: true,
      data: mockRun
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('Rules Breached')).toBeInTheDocument();
    });

    expect(screen.getByText('• Max Drawdown Exceeded')).toBeInTheDocument();
    expect(screen.getByText('• Daily Loss Limit Breached')).toBeInTheDocument();
  });

  test('displays completion state with upgrade button', async () => {
    const mockRun = {
      id: 'run-123',
      template_id: 'quick-start',
      template_name: 'Quick Start Challenge',
      status: 'completed' as const,
      start_time: '2024-01-01T00:00:00Z',
      end_time: '2024-01-02T00:00:00Z',
      duration_hours: 24,
      starting_balance: 10000,
      current_balance: 10600,
      profit_target: 500,
      current_profit: 600,
      max_drawdown_pct: 5,
      daily_loss_limit_pct: 3,
      current_drawdown_pct: 0,
      rules_breached: []
    };

    mockGetMiniChallengeRun.mockResolvedValue({
      success: true,
      data: mockRun
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('Congratulations! 🎉')).toBeInTheDocument();
    });

    expect(screen.getByText(/claim your 20% discount/i)).toBeInTheDocument();
    
    const upgradeButton = screen.getByRole('button', { name: /claim 20% discount/i });
    expect(upgradeButton).toBeInTheDocument();

    fireEvent.click(upgradeButton);
    expect(mockOnUpgradeClick).toHaveBeenCalledWith('run-123');
  });

  test('displays failed state with retry option', async () => {
    const mockRun = {
      id: 'run-123',
      template_id: 'quick-start',
      template_name: 'Quick Start Challenge',
      status: 'failed' as const,
      start_time: '2024-01-01T00:00:00Z',
      end_time: '2024-01-02T00:00:00Z',
      duration_hours: 24,
      starting_balance: 10000,
      current_balance: 9400,
      profit_target: 500,
      current_profit: -600,
      max_drawdown_pct: 5,
      daily_loss_limit_pct: 3,
      current_drawdown_pct: 6,
      rules_breached: ['Max Drawdown Exceeded']
    };

    mockGetMiniChallengeRun.mockResolvedValue({
      success: true,
      data: mockRun
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('Failed')).toBeInTheDocument();
    });

    expect(screen.getByText(/don't give up/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /try again/i })).toHaveAttribute('href', '/mini-challenge');
  });

  test('displays expired state', async () => {
    const mockRun = {
      id: 'run-123',
      template_id: 'quick-start',
      template_name: 'Quick Start Challenge',
      status: 'expired' as const,
      start_time: '2024-01-01T00:00:00Z',
      end_time: '2024-01-02T00:00:00Z',
      duration_hours: 24,
      starting_balance: 10000,
      current_balance: 10300,
      profit_target: 500,
      current_profit: 300,
      max_drawdown_pct: 5,
      daily_loss_limit_pct: 3,
      current_drawdown_pct: 0,
      rules_breached: []
    };

    mockGetMiniChallengeRun.mockResolvedValue({
      success: true,
      data: mockRun
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('Expired')).toBeInTheDocument();
    });

    expect(screen.getByText(/time ran out/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /try again/i })).toHaveAttribute('href', '/mini-challenge');
  });

  test('displays negative profit correctly', async () => {
    const mockRun = {
      id: 'run-123',
      template_id: 'quick-start',
      template_name: 'Quick Start Challenge',
      status: 'active' as const,
      start_time: '2024-01-01T00:00:00Z',
      end_time: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      duration_hours: 24,
      starting_balance: 10000,
      current_balance: 9800,
      profit_target: 500,
      current_profit: -200,
      max_drawdown_pct: 5,
      daily_loss_limit_pct: 3,
      current_drawdown_pct: 2,
      rules_breached: []
    };

    mockGetMiniChallengeRun.mockResolvedValue({
      success: true,
      data: mockRun
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('-$200')).toBeInTheDocument();
    });
  });

  test('handles API errors gracefully', async () => {
    mockGetMiniChallengeRun.mockResolvedValue({
      success: false,
      error: 'Failed to fetch run'
    });

    render(<MiniChallengeWidget userId={mockUserId} onUpgradeClick={mockOnUpgradeClick} />);

    await waitFor(() => {
      expect(screen.getByText('No Active Mini Challenge')).toBeInTheDocument();
    });
  });
});
