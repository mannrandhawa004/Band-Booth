import { http } from "./http";
import { getPage } from "../utils/api";

export const contactsApi = {
  submit: (data: { name: string; email: string; phone?: string; message: string }) =>
    http.post("/contact", data),
  adminListPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/admin/contacts", { limit: 25, ...params }),
};
