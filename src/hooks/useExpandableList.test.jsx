import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import useExpandableList from './useExpandableList';

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.style.removeProperty('scroll-padding-bottom');
});

function renderList() {
  function List() {
    const { visible, toggle } = useExpandableList([1, 2, 3], 1);
    return <><ul>{visible.map(item => <li key={item}>{item}</li>)}</ul>
      <button onClick={toggle}>Toggle</button><button>Other</button></>;
  }
  render(<List />);
  const trigger = screen.getByRole('button', { name: 'Toggle' });
  trigger.scrollIntoView = vi.fn();
  let top = 100;
  vi.spyOn(trigger, 'getBoundingClientRect').mockImplementation(() => ({ top, bottom: top + 44, left: 20, right: 120 }));
  return { user: userEvent.setup(), trigger, setTop: value => { top = value; } };
}

describe('useExpandableList', () => {
  it('retains keyboard focus without scrolling a visible toggle', async () => {
    const { user, trigger } = renderList();
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(trigger).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(trigger).toHaveFocus();
    expect(trigger.scrollIntoView).not.toHaveBeenCalled();
  });

  it('scrolls a focused keyboard toggle only far enough to return it to view', async () => {
    const { user, trigger, setTop } = renderList();
    trigger.focus();
    setTop(window.innerHeight + 200);
    await user.keyboard('{Enter}');
    expect(trigger.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
    expect(trigger).toHaveFocus();
    setTop(-100);
    await user.keyboard(' ');
    expect(trigger.scrollIntoView).toHaveBeenCalledTimes(2);
    expect(trigger).toHaveFocus();
  });

  it('preserves the reading position on pointer expansion, then recovers an offscreen collapse toggle', async () => {
    const { user, trigger, setTop } = renderList();
    setTop(window.innerHeight + 200);
    await user.click(trigger);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(trigger.scrollIntoView).not.toHaveBeenCalled();
    setTop(-100);
    await user.click(trigger);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(trigger.scrollIntoView).toHaveBeenCalledOnce();
    expect(trigger.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
  });

  it('does not scroll a pointer collapse when the toggle remains visible', async () => {
    const { user, trigger } = renderList();
    await user.click(trigger);
    await user.click(trigger);
    expect(trigger.scrollIntoView).not.toHaveBeenCalled();
  });

  it('keeps keyboard focus clear of the fixed mobile navigation', async () => {
    const { user, trigger, setTop } = renderList();
    document.documentElement.style.scrollPaddingBottom = '98px';
    setTop(window.innerHeight - 60);
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(trigger.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
  });

  it('does not scroll back to a keyboard trigger after focus moves elsewhere', () => {
    const { trigger, setTop } = renderList();
    setTop(window.innerHeight + 200);
    act(() => {
      trigger.focus();
      fireEvent.click(trigger, { detail: 0 });
      screen.getByRole('button', { name: 'Other' }).focus();
    });
    expect(trigger.scrollIntoView).not.toHaveBeenCalled();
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
