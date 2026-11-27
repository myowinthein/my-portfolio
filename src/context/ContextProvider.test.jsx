import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import useData from '../hooks/useData';
import ContextProvider from './ContextProvider';

vi.mock('../hooks/AllBlogData', () => ({
  default: () => ({ blogsData: ['stub-post'], isLoading: false }),
}));

const Consumer = () => {
  const value = useData();
  return <div data-testid="consumer">{value.isLoading ? 'loading' : value.blogsData[0]}</div>;
};

describe('ContextProvider', () => {
  it('makes feed data available to descendants through useData', () => {
    render(
      <ContextProvider>
        <Consumer />
      </ContextProvider>
    );
    expect(screen.getByTestId('consumer')).toHaveTextContent('stub-post');
  });
});
