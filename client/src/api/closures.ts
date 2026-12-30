import { api, getAll, getPage } from "../utils/api";

export type Closure = {
  id: number;
  room_id: number | null;
  room_name?: string | null;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  reason: string;
  created_by?: number | null;
  created_at?: string;
};

export const closuresApi = {
  list: <T = Closure>(params: Record<string, string | number> = {}) =>
    getAll<T>("/admin/closures", params),
  listPage: <T = Closure>(params: Record<string, string | number | boolean> = {}) =>
    getPage<T>("/admin/closures", { limit: 25, ...params }),
  create: (data: {
    room_id?: number | null;
    start_date: string;
    end_date?: string;
    start_time?: string;
    end_time?: string;
    reason: string;
  }) => api.post("/admin/closures", data),
  remove: (id: number) => api.delete("/admin/closures/" + id),
};
