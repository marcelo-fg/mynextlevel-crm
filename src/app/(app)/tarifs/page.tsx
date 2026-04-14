import { Topbar } from "@/components/layout/topbar";
import { TarifsWrapper } from "@/components/tarifs/tarifs-wrapper";

export default function TarifsPage() {
  return (
    <>
      <Topbar title="Tarifs" />
      <div className="flex-1 p-6">
        <TarifsWrapper />
      </div>
    </>
  );
}
