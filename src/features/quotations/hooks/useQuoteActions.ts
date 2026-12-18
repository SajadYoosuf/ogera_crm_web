"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  sendQuotation,
  acceptQuotation,
  rejectQuotation,
  convertQuotationToSale,
  deleteQuotation,
} from "../api/quotations";
import type { QuotationResponse } from "../types";

type ActionState = { loading: boolean; error: string | null };

const idle: ActionState = { loading: false, error: null };

export function useQuoteActions(onSuccess?: (quote: QuotationResponse) => void) {
  const { token } = useAuth();
  const [state, setState] = useState<ActionState>(idle);

  function wrap<T extends unknown[]>(fn: (token: string, ...args: T) => Promise<QuotationResponse>) {
    return async (...args: T): Promise<QuotationResponse | null> => {
      if (!token) return null;
      setState({ loading: true, error: null });
      try {
        const result = await fn(token, ...args);
        setState(idle);
        onSuccess?.(result);
        return result;
      } catch (e: unknown) {
        setState({ loading: false, error: e instanceof Error ? e.message : "Action failed" });
        return null;
      }
    };
  }

  const send = wrap((token, id: number) => sendQuotation(token, id));
  const accept = wrap((token, id: number) => acceptQuotation(token, id));
  const reject = wrap((token, id: number, reason: string) =>
    rejectQuotation(token, id, { reject_reason: reason }),
  );

  const [convertState, setConvertState] = useState<{
    loading: boolean;
    error: string | null;
    result: { sale_id: number | null; sale_no: string | null } | null;
  }>({ loading: false, error: null, result: null });

  async function convert(id: number): Promise<{ sale_id: number | null; sale_no: string | null } | null> {
    if (!token) return null;
    setConvertState({ loading: true, error: null, result: null });
    try {
      const result = await convertQuotationToSale(token, id);
      setConvertState({ loading: false, error: null, result });
      return result;
    } catch (e: unknown) {
      setConvertState({
        loading: false,
        error: e instanceof Error ? e.message : "Convert failed",
        result: null,
      });
      return null;
    }
  }

  async function softDelete(id: number): Promise<boolean> {
    if (!token) return false;
    setState({ loading: true, error: null });
    try {
      await deleteQuotation(token, id);
      setState(idle);
      return true;
    } catch (e: unknown) {
      setState({ loading: false, error: e instanceof Error ? e.message : "Delete failed" });
      return false;
    }
  }

  return {
    send,
    accept,
    reject,
    convert,
    softDelete,
    loading: state.loading || convertState.loading,
    error: state.error || convertState.error,
    convertResult: convertState.result,
  };
}
