import { api, getAll, getPage } from "../utils/api";

const ROOMS_TTL_MS = 60_000;
let cachedRooms: { data: unknown[]; ts: number } | null = null;
let inFlightRooms: Promise<unknown[]> | null = null;

function invalidateRoomsCache() {
  cachedRooms = null;
  inFlightRooms = null;
}

export const roomsApi = {
  list: <T>(): Promise<T[]> => {
    if (cachedRooms && Date.now() - cachedRooms.ts < ROOMS_TTL_MS) {
      return Promise.resolve(cachedRooms.data as T[]);
    }
    if (inFlightRooms) return inFlightRooms as Promise<T[]>;
    inFlightRooms = getAll<T>("/user/rooms")
      .then((items) => {
        cachedRooms = { data: items, ts: Date.now() };
        return items;
      })
      .finally(() => {
        inFlightRooms = null;
      });
    return inFlightRooms as Promise<T[]>;
  },
  listPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/user/rooms", { limit: 25, ...params }),
  detail: (id: string | number) => api.get("/user/rooms/" + id),
  availability: (id: string | number, date: string) =>
    api.get("/user/rooms/" + id + "/availability", { params: { date } }),
  adminList: <T>(params: Record<string, string | number> = {}) => getAll<T>("/admin/rooms", params),
  adminListPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/admin/rooms", { limit: 25, ...params }),
  adminDetail: (id: number) => api.get("/admin/rooms/" + id),
  create: (data: object) => api.post("/admin/rooms", data).finally(invalidateRoomsCache),
  update: (id: number, data: object) => api.put("/admin/rooms/" + id, data).finally(invalidateRoomsCache),
  remove: (id: number) => api.delete("/admin/rooms/" + id).finally(invalidateRoomsCache),
};
