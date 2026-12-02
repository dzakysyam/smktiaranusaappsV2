import { PerjalananBerkasLanding } from "./perjalanan-berkas";

export default function Home() {
  const showDevPreview = process.env.NODE_ENV === "development";
  return <PerjalananBerkasLanding showDevPreview={showDevPreview} />;
}
