import type { Metadata } from "next";
import { DriveGame } from "@/components/drive-game";

export const metadata: Metadata = {
  title: "Ngurilingan Bandung | Gera Anggara Putra",
  description: "A small 3D driving game around a stylised Bandung, built procedurally with three.js.",
};

export default function DrivePage() {
  return <DriveGame />;
}
