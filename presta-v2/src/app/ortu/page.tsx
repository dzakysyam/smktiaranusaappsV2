import type { Metadata } from "next";
import { FormOrtu } from "@/components/form-ortu";

export const metadata: Metadata = {
  title: "Kabar kehadiran untuk orang tua",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Halaman publik tanpa login: orang tua mengisi nomor WhatsApp/email lewat tautan rahasia dari wali kelas. */
export default function HalamanOrtu() {
  return <FormOrtu />;
}
