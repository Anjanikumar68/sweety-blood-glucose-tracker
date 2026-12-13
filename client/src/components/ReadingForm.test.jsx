import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { readingsApi } from '../api/client.js';
import { getTodayLocalDate } from '../utils/readings.js';
import ReadingForm from './ReadingForm.jsx';

vi.mock('../api/client.js', () => ({
  readingsApi: {
    list: vi.fn(),
  },
}));

function getFutureDateString() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const day = String(tomorrow.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

describe('ReadingForm', () => {
  const today = getTodayLocalDate();

  beforeEach(() => {
    vi.clearAllMocks();
    readingsApi.list.mockResolvedValue({ readings: [] });
  });

  test('shows required error when glucose value is empty', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(<ReadingForm onSave={onSave} refreshToken={0} />);
    await waitFor(() => expect(readingsApi.list).toHaveBeenCalled());

    await user.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onSave).not.toHaveBeenCalled();
  });

  test('validates whole number range between 40 and 600 mg/dl', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(<ReadingForm onSave={onSave} refreshToken={0} />);
    await waitFor(() => expect(readingsApi.list).toHaveBeenCalled());

    const valueInput = screen.getByLabelText('Glucose value (mg/dl)');
    const submitBtn = screen.getByRole('button', { name: 'Add reading' });

    for (const invalidValue of ['39', '601', '120.5']) {
      await user.clear(valueInput);
      await user.type(valueInput, invalidValue);
      await user.click(submitBtn);

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Value must be between 40 and 600 mg/dl.'
      );
      expect(onSave).not.toHaveBeenCalled();
    }
  });

  test('rejects future dates with exact validation message', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(<ReadingForm onSave={onSave} refreshToken={0} />);
    await waitFor(() => expect(readingsApi.list).toHaveBeenCalled());

    const dateInput = screen.getByLabelText('Date');
    fireEvent.change(dateInput, { target: { value: getFutureDateString() } });
    await user.type(screen.getByLabelText('Glucose value (mg/dl)'), '110');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(onSave).not.toHaveBeenCalled();
  });

  test('prevents duplicate slot reading on the same date', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    readingsApi.list.mockResolvedValue({
      readings: [{ id: 10, date: today, slot: 'After lunch', value: 140 }],
    });

    render(<ReadingForm onSave={onSave} refreshToken={0} />);
    await waitFor(() =>
      expect(screen.getByText(/1 of 4 slots used/)).toBeInTheDocument()
    );

    await user.selectOptions(screen.getByLabelText('Time slot'), 'After lunch');
    await user.type(screen.getByLabelText('Glucose value (mg/dl)'), '150');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'You already have an After lunch reading for this date.'
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  test('enforces maximum 4 readings per day', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    readingsApi.list.mockResolvedValue({
      readings: [
        { id: 1, date: today, slot: 'Morning (fasting)', value: 95 },
        { id: 2, date: today, slot: 'After breakfast', value: 130 },
        { id: 3, date: today, slot: 'After lunch', value: 142 },
        { id: 4, date: today, slot: 'After dinner', value: 125 },
      ],
    });

    render(<ReadingForm onSave={onSave} refreshToken={0} />);
    await waitFor(() =>
      expect(screen.getByText(/4 of 4 slots used/)).toBeInTheDocument()
    );

    await user.type(screen.getByLabelText('Glucose value (mg/dl)'), '110');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'You can add only 4 readings per day.'
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  test('submits valid reading and clears value input', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(<ReadingForm onSave={onSave} refreshToken={0} />);
    await waitFor(() => expect(readingsApi.list).toHaveBeenCalled());

    await user.selectOptions(screen.getByLabelText('Time slot'), 'After dinner');
    const valueInput = screen.getByLabelText('Glucose value (mg/dl)');
    await user.type(valueInput, '126');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        date: today,
        slot: 'After dinner',
        value: 126,
      });
    });

    expect(valueInput).toHaveValue(null);
  });

  test('supports edit mode prefill, saving changes, and cancel', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onCancelEdit = vi.fn();
    const editingReading = {
      id: 42,
      date: today,
      slot: 'After lunch',
      value: 145,
    };

    readingsApi.list.mockResolvedValue({ readings: [editingReading] });

    render(
      <ReadingForm
        editingReading={editingReading}
        refreshToken={0}
        onSave={onSave}
        onCancelEdit={onCancelEdit}
      />
    );
    await waitFor(() => expect(readingsApi.list).toHaveBeenCalled());

    const valueInput = screen.getByLabelText('Glucose value (mg/dl)');
    expect(valueInput).toHaveValue(145);

    await user.clear(valueInput);
    await user.type(valueInput, '152');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        date: today,
        slot: 'After lunch',
        value: 152,
      });
    });

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancelEdit).toHaveBeenCalledTimes(1);
  });
});
