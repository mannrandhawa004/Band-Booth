import axios from "axios";

export const http = axios.create({
  baseURL: (import.meta.env.VITE_API_URL?.trim() || "/api").replace(/\/+$/, ""),
  timeout: 15000,
  headers: { Accept: "application/json" },
});
