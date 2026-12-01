import { render, screen, waitFor } from '@testing-library/react';
import { DocumentOverview } from './DocumentOverview';
import { apiService } from '@/services/api';

jest.mock('@/services/api', () => ({
  apiService: {
    getDocuments: jest.fn(),
    getTemplates: jest.fn(),
  },
}));

describe('DocumentOverview', () => {
  beforeEach(() => {
    (apiService.getDocuments as jest.Mock).mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 1, total: 3 },
    });
    (apiService.getTemplates as jest.Mock).mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 1, total: 5 },
    });
  });

  it('renders the document management overview statistics', async () => {
    render(<DocumentOverview />);

    expect(screen.getByText('Overview')).toBeTruthy();
    expect(screen.getByText('Total Documents')).toBeTruthy();
    expect(screen.getByText('Pending Review')).toBeTruthy();
    expect(screen.getByText('Templates')).toBeTruthy();
    expect(screen.getByText('Collaborators')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument();
    });
  });
});
