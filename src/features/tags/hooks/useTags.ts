import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { type Tag, listTags, createTag, updateTag, deleteTag } from "../api/tags";
import type { TagCreateInput, TagUpdateInput } from "../api/tags";

export function useTags() {
  const { token } = useAuth();
  const [items, setItems] = useState<Tag[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError("");
    try {
      const res = await listTags(token);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tags.");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const create = useCallback(async (body: TagCreateInput): Promise<Tag> => {
    if (!token) throw new Error("Not signed in");
    const tag = await createTag(token, body);
    setItems((prev) => [...prev, tag].sort((a, b) => a.name.localeCompare(b.name)));
    return tag;
  }, [token]);

  const update = useCallback(async (tagId: number, body: TagUpdateInput): Promise<Tag> => {
    if (!token) throw new Error("Not signed in");
    const tag = await updateTag(token, tagId, body);
    setItems((prev) => prev.map((t) => t.id === tagId ? tag : t).sort((a, b) => a.name.localeCompare(b.name)));
    return tag;
  }, [token]);

  const remove = useCallback(async (tagId: number): Promise<void> => {
    if (!token) throw new Error("Not signed in");
    await deleteTag(token, tagId);
    setItems((prev) => prev.filter((t) => t.id !== tagId));
  }, [token]);

  return { items, isLoading, error, reload: load, create, update, remove };
}
