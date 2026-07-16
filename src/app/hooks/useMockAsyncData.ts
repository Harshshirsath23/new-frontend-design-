/**
 * useMockAsyncData - Hook for loading mock data with simulated async delay
 * This is frontend-only mock data. Replace with actual API calls in backend phase.
 */

import { useState, useEffect } from 'react';

export interface MockDataOption {
  value: string;
  label: string;
}

// Mock data for different dropdowns
const MOCK_DATA: Record<string, MockDataOption[]> = {
  supportToClientList: [
    { value: 'client-001', label: 'Acme Corporation' },
    { value: 'client-002', label: 'TechVision Inc' },
    { value: 'client-003', label: 'Global Solutions Ltd' },
    { value: 'client-004', label: 'Enterprise Systems' },
    { value: 'client-005', label: 'Digital Innovations' },
  ],
  grade: [
    { value: 'grade-001', label: 'Grade A - Executive' },
    { value: 'grade-002', label: 'Grade B - Senior Manager' },
    { value: 'grade-003', label: 'Grade C - Manager' },
    { value: 'grade-004', label: 'Grade D - Senior Specialist' },
    { value: 'grade-005', label: 'Grade E - Specialist' },
    { value: 'grade-006', label: 'Grade F - Junior Specialist' },
  ],
  costCenter: [
    { value: 'cc-001', label: 'CC-001: R&D Department' },
    { value: 'cc-002', label: 'CC-002: Sales & Marketing' },
    { value: 'cc-003', label: 'CC-003: Operations' },
    { value: 'cc-004', label: 'CC-004: Finance' },
    { value: 'cc-005', label: 'CC-005: Human Resources' },
    { value: 'cc-006', label: 'CC-006: IT Infrastructure' },
  ],
  division: [
    { value: 'div-001', label: 'Products Division' },
    { value: 'div-002', label: 'Services Division' },
    { value: 'div-003', label: 'Consulting Division' },
    { value: 'div-004', label: 'Digital Solutions Division' },
  ],
  onSiteDirector: [
    { value: 'emp-001', label: 'Raj Kumar - Senior Director' },
    { value: 'emp-002', label: 'Priya Sharma - Regional Head' },
    { value: 'emp-003', label: 'Amit Patel - Project Director' },
    { value: 'emp-004', label: 'Neha Singh - Facilities Manager' },
  ],
  batch: [
    { value: 'batch-2024-01', label: 'Batch 2024-Q1' },
    { value: 'batch-2024-02', label: 'Batch 2024-Q2' },
    { value: 'batch-2024-03', label: 'Batch 2024-Q3' },
    { value: 'batch-2023-04', label: 'Batch 2023-Q4' },
  ],
  route: [
    { value: 'route-001', label: 'Route 01: Sector 62 to Office' },
    { value: 'route-002', label: 'Route 02: DLF Cyber City' },
    { value: 'route-003', label: 'Route 03: Noida Expressway' },
    { value: 'route-004', label: 'Route 04: Golf Course Road' },
    { value: 'route-005', label: 'Route 05: MG Road' },
  ],
};

interface UseMockAsyncDataOptions {
  delay?: number;
  searchable?: boolean;
}

export function useMockAsyncData(
  dataKey: keyof typeof MOCK_DATA,
  searchTerm: string = '',
  options: UseMockAsyncDataOptions = {}
) {
  const { delay = 300, searchable = true } = options;
  const [data, setData] = useState<MockDataOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    // Simulate network delay
    const timer = setTimeout(() => {
      try {
        const baseData = MOCK_DATA[dataKey] || [];
        
        if (searchable && searchTerm.trim()) {
          const filtered = baseData.filter((item) =>
            item.label.toLowerCase().includes(searchTerm.toLowerCase())
          );
          setData(filtered);
        } else {
          setData(baseData);
        }
        setLoading(false);
      } catch (err) {
        setError('Failed to load data');
        setLoading(false);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [dataKey, searchTerm, delay, searchable]);

  return { data, loading, error };
}

/**
 * Hook for single async data load (not search-dependent)
 */
export function useMockAsyncDataLoad(
  dataKey: keyof typeof MOCK_DATA,
  options: UseMockAsyncDataOptions = {}
) {
  const { delay = 300 } = options;
  const [data, setData] = useState<MockDataOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const baseData = MOCK_DATA[dataKey] || [];
        setData(baseData);
        setLoading(false);
      } catch (err) {
        setError('Failed to load data');
        setLoading(false);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [dataKey, delay]);

  return { data, loading, error };
}
