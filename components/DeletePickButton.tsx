"use client";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export default function DeletePickButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await fetch(`/api/saved?id=${encodeURIComponent(id)}`, { method: "DELETE" });
        router.refresh();
      }}
      className="rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-rose-300"
      aria-label="Delete saved pick"
    >
      <Trash2 size={16} />
    </button>
  );
}
