import { describe, it, expect, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import useExpandableList from './useExpandableList';

describe('useExpandableList', () => {
  it('keeps the focused keyboard trigger in view after expansion and collapse', async () => {
    const user = userEvent.setup();
    function List() {
      const { visible, toggle } = useExpandableList([1, 2, 3], 1);
      return <><ul>{visible.map(item => <li key={item}>{item}</li>)}</ul><button onClick={toggle}>Toggle</button></>;
    }
    render(<List />);
    const trigger = screen.getByRole('button', { name: 'Toggle' });
    trigger.scrollIntoView = vi.fn();
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(trigger).toHaveFocus();
    expect(trigger.scrollIntoView).toHaveBeenCalledTimes(1);
    await user.keyboard(' ');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(trigger).toHaveFocus();
    expect(trigger.scrollIntoView).toHaveBeenCalledTimes(2);
    await user.click(trigger);
    expect(trigger.scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it('shows only the initial count of items by default', () => {
    const { result } = renderHook(() => useExpandableList([1, 2, 3, 4, 5], 2));
    expect(result.current.visible).toEqual([1, 2]);
    expect(result.current.showAll).toBe(false);
  });

  it('shows all items after toggle', () => {
    const { result } = renderHook(() => useExpandableList([1, 2, 3, 4, 5], 2));
    act(() => result.current.toggle());
    expect(result.current.visible).toEqual([1, 2, 3, 4, 5]);
    expect(result.current.showAll).toBe(true);
  });

  it('collapses back to the initial count after toggling twice', () => {
    const { result } = renderHook(() => useExpandableList([1, 2, 3, 4, 5], 2));
    act(() => result.current.toggle());
    act(() => result.current.toggle());
    expect(result.current.visible).toEqual([1, 2]);
    expect(result.current.showAll).toBe(false);
  });

  it('returns the full list unchanged when initialCount exceeds its length', () => {
    const { result } = renderHook(() => useExpandableList([1, 2], 5));
    expect(result.current.visible).toEqual([1, 2]);
  });
});
