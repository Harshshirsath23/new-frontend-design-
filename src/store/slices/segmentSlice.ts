import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  listEmployeeSegments,
  createEmployeeSegment,
  updateEmployeeSegment,
  deleteEmployeeSegment,
  archiveEmployeeSegment,
  type SegmentRecord,
} from '@/api/segmentApi';

export interface FilterRow {
  id: string;
  field: string;
  operator: string;
  value: string;
}

export interface CriteriaGroup {
  id: string;
  conjunction: 'AND' | 'OR';
  rows: FilterRow[];
}

export interface Segment {
  id: string;
  name: string;
  createdBy: string;
  createdDate: string;
  totalEmployees: number;
  source: 'Based on employee filter criteria' | 'Manual, ad hoc list of employees';
  employeeIds: string[]; // Used for manual ad hoc lists
  criteriaGroups: CriteriaGroup[]; // Used for criteria-based segmentation
  quickFilters: string[]; // Selected predefined filter tags
  employeeFilterId?: string | null;
  filterName?: string | null;
  isArchived?: boolean;
}

export interface SharedFilter {
  id: string;
  title: string;
  criteriaGroups: CriteriaGroup[];
  quickFilters: string[];
}

interface SegmentState {
  segments: Segment[];
  sharedFilters: SharedFilter[];
  loading: boolean;
}

const DEFAULT_SHARED_FILTERS: SharedFilter[] = [
  {
    id: 'sf-1',
    title: 'Senior Tenure',
    criteriaGroups: [
      {
        id: 'g-sf1',
        conjunction: 'AND',
        rows: [
          { id: 'r-sf1', field: 'Years In Service', operator: 'GREATER THAN', value: '5' }
        ]
      }
    ],
    quickFilters: ['All Current Employees']
  }
];

function normalizeSegmentRecord(segment: SegmentRecord): Segment {
  const source = segment.sourceMode === 'MANUAL'
    ? 'Manual, ad hoc list of employees'
    : 'Based on employee filter criteria';

  const groups = ((segment.ruleConfig as any)?.groups || []) as any[];
  const criteriaGroups = groups.map((group) => ({
    id: group.id || `g-${Date.now()}`,
    conjunction: (group.conjunction || group.operator || 'AND') as 'AND' | 'OR',
    rows: (group.rules || []).map((rule: any) => ({
      id: rule.id || `r-${Date.now()}`,
      field: rule.field || '',
      operator: rule.operator || rule.condition || '',
      value: rule.value != null ? String(rule.value) : '',
    })),
  }));

  return {
    id: segment.id,
    name: segment.segmentTitle || segment.title || '',
    createdBy: segment.createdBy ? String(segment.createdBy) : 'admin',
    createdDate: segment.createdAt ? String(segment.createdAt).split('T')[0] : '',
    totalEmployees: segment.memberCount ?? segment.staffCount ?? 0,
    source,
    employeeIds: [],
    criteriaGroups,
    quickFilters: segment.quickFilterTags || [],
    employeeFilterId: segment.employeeFilterId ?? null,
    filterName: segment.filterName ?? null,
    isArchived: segment.is_active === false,
  };
}

export const fetchSegments = createAsyncThunk(
  'segment/fetchSegments',
  async (params: { search?: string; sourceMode?: string; page?: number; limit?: number } = {}) => {
    const response = await listEmployeeSegments(params);
    return response.data.map(normalizeSegmentRecord);
  },
);

export const createSegmentAsync = createAsyncThunk(
  'segment/createSegment',
  async (payload: {
    segmentTitle: string;
    sourceMode: 'FILTER' | 'MANUAL';
    quickFilters?: string[];
    ruleConfig?: Record<string, unknown>;
    employeeIds?: string[];
    code?: string;
    employeeFilterId?: string | null;
  }) => {
    const response = await createEmployeeSegment(payload);
    return normalizeSegmentRecord(response);
  },
);

export const updateSegmentAsync = createAsyncThunk(
  'segment/updateSegment',
  async (args: {
    segmentId: string;
    payload: {
      segmentTitle?: string;
      sourceMode?: 'FILTER' | 'MANUAL';
      quickFilters?: string[];
      ruleConfig?: Record<string, unknown>;
      employeeIds?: string[];
      code?: string;
      employeeFilterId?: string | null;
    };
  }) => {
    const response = await updateEmployeeSegment(args.segmentId, args.payload);
    return normalizeSegmentRecord(response);
  },
);

export const deleteSegmentAsync = createAsyncThunk(
  'segment/deleteSegment',
  async (segmentId: string) => {
    await deleteEmployeeSegment(segmentId);
    return segmentId;
  },
);

export const archiveSegmentAsync = createAsyncThunk(
  'segment/archiveSegment',
  async (args: { segmentId: string; archived: boolean }) => {
    const response = await archiveEmployeeSegment(args.segmentId, args.archived);
    return normalizeSegmentRecord(response);
  },
);

const initialState: SegmentState = {
  segments: [],
  sharedFilters: DEFAULT_SHARED_FILTERS,
  loading: false,
};

const segmentSlice = createSlice({
  name: 'segment',
  initialState,
  reducers: {
    addSegment: (state, action: PayloadAction<Segment>) => {
      state.segments.unshift(action.payload);
    },
    updateSegment: (state, action: PayloadAction<Segment>) => {
      const idx = state.segments.findIndex((s) => s.id === action.payload.id);
      if (idx !== -1) {
        state.segments[idx] = action.payload;
      }
    },
    deleteSegment: (state, action: PayloadAction<string>) => {
      state.segments = state.segments.filter((s) => s.id !== action.payload);
    },
    duplicateSegment: (state, action: PayloadAction<string>) => {
      const base = state.segments.find((s) => s.id === action.payload);
      if (base) {
        state.segments.unshift({
          ...base,
          id: `seg-${Date.now()}`,
          name: `${base.name} (Copy)`,
          createdDate: new Date().toISOString().split('T')[0],
        });
      }
    },
    archiveSegment: (state, action: PayloadAction<string>) => {
      const seg = state.segments.find((s) => s.id === action.payload);
      if (seg) {
        seg.isArchived = !seg.isArchived;
      }
    },
    addSharedFilter: (state, action: PayloadAction<SharedFilter>) => {
      state.sharedFilters.unshift(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSegments.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchSegments.fulfilled, (state, action) => {
        state.loading = false;
        state.segments = action.payload;
      })
      .addCase(fetchSegments.rejected, (state) => {
        state.loading = false;
      })
      .addCase(createSegmentAsync.fulfilled, (state, action) => {
        state.segments.unshift(action.payload);
      })
      .addCase(updateSegmentAsync.fulfilled, (state, action) => {
        const idx = state.segments.findIndex((s) => s.id === action.payload.id);
        if (idx !== -1) {
          state.segments[idx] = action.payload;
        }
      })
      .addCase(deleteSegmentAsync.fulfilled, (state, action) => {
        state.segments = state.segments.filter((s) => s.id !== action.payload);
      })
      .addCase(archiveSegmentAsync.fulfilled, (state, action) => {
        const idx = state.segments.findIndex((s) => s.id === action.payload.id);
        if (idx !== -1) {
          state.segments[idx] = action.payload;
        }
      });
  },
});

export const { 
  addSegment, 
  updateSegment, 
  deleteSegment, 
  duplicateSegment, 
  archiveSegment, 
  addSharedFilter 
} = segmentSlice.actions;

export default segmentSlice.reducer;
