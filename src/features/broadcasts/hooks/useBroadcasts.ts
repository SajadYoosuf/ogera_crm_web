import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { type Broadcast, type BroadcastListResponse, listBroadcasts } from "../api/broadcasts";

const PAGE_SIZE = 20;

export function useBroadcasts() {
  const { token } = useAuth();
  const [items, setItems] = useState<Broadcast[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError("");
    try {
      const res: BroadcastListResponse = await listBroadcasts(token, page, PAGE_SIZE);
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load broadcasts.");
    } finally {
      setIsLoading(false);
    }
  }, [token, page]);

  useEffect(() => { void load(); }, [load]);

  return { items, total, page, setPage, pageSize: PAGE_SIZE, isLoading, error, reload: load };
}
