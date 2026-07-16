export interface LeavePolicyRecord {
  id: string;
  code: string;
  name: string;
  description?: string;
  effective_from: string;
  effective_to?: string;
  version?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
  created_by?: string;
  updated_by?: string;
}
