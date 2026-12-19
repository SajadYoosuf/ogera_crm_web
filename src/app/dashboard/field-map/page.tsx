import { Suspense } from "react";
import FieldMapView from "@/features/field-map/FieldMapView";

export const metadata = { title: "Field map – Ogera CRM" };

export default function FieldMapPage() {
  return (
    <Suspense fallback={null}>
      <FieldMapView />
    </Suspense>
  );
}
