import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import { notFound } from "next/navigation";
import { loadPack } from "@/lib/store";
import CheckForm from "./CheckForm";

export const dynamic = "force-dynamic";

export default async function CheckPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pack = await loadPack(id);
  if (!pack) notFound();
  const t = pack.tender;
  return (
    <>
    <AppHeader />
    <main className="band">
      <div className="wrap" style={{ display: "grid", gap: 18 }}>
        <div>
          <Link href={`/pack/${pack.id}`} className="small mut">← Back to the bid pack</Link>
          <h1 style={{ marginTop: 8 }}>Final check before you send</h1>
          <p className="mut" style={{ maxWidth: 680 }}>
            For {t.title}. Checks file sizes and types, that every required file is there, that no prices slipped into the wrong file, and that each mandatory criterion is referenced.
          </p>
        </div>
        <CheckForm packId={pack.id} slots={t.files_to_send.map((f) => ({ name: f.name, is_financial: f.is_financial }))} maxMb={t.max_attachment_mb} />
      </div>
    </main>
    </>
  );
}
