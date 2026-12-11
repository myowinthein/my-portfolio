import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Achievements from './Achievements';
import { careerSince, totalExperiences, totalDeliveredProjects } from '../../config';

describe('Achievements', () => {
  it('renders four stats with their labels', () => {
    const { container } = render(<Achievements />);
    expect(screen.getByText('years of experience')).toBeInTheDocument();
    expect(screen.getByText('selected projects')).toBeInTheDocument();
    expect(screen.getByText('career start')).toBeInTheDocument();
    expect(screen.getByText('companies')).toBeInTheDocument();
    expect(container.querySelectorAll('.box-stats')).toHaveLength(4);
  });

  it('shows a "+" suffix only on the stats flagged withPlus', () => {
    render(<Achievements />);
    const projectsStat = screen.getByText(String(totalDeliveredProjects));
    expect(projectsStat.querySelector('span')).toBeNull();
    expect(screen.getByText(String(careerSince)).querySelector('span')).toBeNull();
    const companiesStat = screen.getByText('companies').nextElementSibling;
    expect(companiesStat).toHaveTextContent(/^4$/);
    expect(companiesStat.querySelector('span')).toBeNull();

    const experienceStat = screen.getByText(String(totalExperiences));
    expect(experienceStat.querySelector('span')).toHaveTextContent('+');
  });
});
