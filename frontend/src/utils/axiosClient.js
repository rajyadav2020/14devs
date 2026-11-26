import axios from "axios";

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// Turn any axios error into a readable sentence for the UI.
export const errorMessage = (err, fallback = "Something went wrong. Try again.") => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data.replace(/^Error:\s*/i, "");
  if (data?.message) return data.message;
  if (data?.error) return data.error;
  if (err?.code === "ERR_NETWORK") return "Can't reach the server. Check that the backend is running.";
  return err?.message || fallback;
};

export default axiosClient;
