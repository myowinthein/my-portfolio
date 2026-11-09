import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Achievements from './Achievements';
import { totalExperiences, totalDeliveredProjects } from '../../config';

describe('Achievements', () => {
  it('renders exactly two stats with their approved labels', () => {
    const { container } = render(<Achievements />);
    expect(screen.getByText('years of experience')).toBeInTheDocument();
    expect(screen.getByText('selected projects')).toBeInTheDocument();
    expect(container.querySelectorAll('.box-stats')).toHaveLength(2);
  });

  it('shows a "+" suffix only on the stats flagged withPlus', () => {
    render(<Achievements />);
    const projectsStat = screen.getByText(String(totalDeliveredProjects));
    expect(projectsStat.querySelector('span')).toBeNull();

    const experienceStat = screen.getByText(String(totalExperiences));
    expect(experienceStat.querySelector('span')).toHaveTextContent('+');
  });

  it('renders the real config-driven numbers', () => {
    render(<Achievements />);
    expect(screen.getByText(String(totalExperiences))).toBeInTheDocument();
    expect(screen.getByText(String(totalDeliveredProjects))).toBeInTheDocument();
  });
});
