import { api, getPage } from "../utils/api";

export const closuresApi = {
  listPage: <T>(params: Record<string, string | number | boolean> = {}) =>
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
